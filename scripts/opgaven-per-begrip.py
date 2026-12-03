"""Kies per begrip 2 à 3 opgaven om het begrip te oefenen, op basis van de opgavenindex.

Gebruik:
  python scripts/opgaven-per-begrip.py begrippen-PE-M3.json index-PE-M3.json [onderwerpen-PE-M3.json]
  python scripts/opgaven-per-begrip.py begrippen-PIN-H5-H6.json index-PIN.json

Het script schrijft opgaven-<MODULE>.json naast het begrippenbestand, met per begrip een regel als
  "hoeveelheidsaanpasser": {"begrip": "...", "vast": false, "opgaven": [{"ref": "Oefenboekje 9g", "blz": 11, "wat": "Uitleggen ..."}]}
Dat bestand mag je met de hand aanpassen. Zet dan "vast": true bij dat begrip: het script laat het
de volgende keer staan. Begrippen zonder opgave krijgen een lege lijst; vul die zelf aan.

Hoe het script kiest:
  - alleen opgaven die toetsstof zijn (stof = true);
  - het begrip (of een synoniem) staat in de omschrijving of bij de begrippen van de opgave,
    of de opgave hoort bij een onderwerp waar het begrip onder valt (alleen als er onderwerpen zijn);
  - toepassen gaat voor: Snappen > Doen > Weten (alleen de definitie opschrijven telt het minst);
  - oefenboekje, opgegeven opgaven en toepas- of examenopgaven krijgen een kleine voorrang;
  - per begrip maximaal 3 opgaven, uit verschillende hoofdopgaven, en het liefst uit het
    eigen hoofdstuk of de eigen paragraaf;
  - is er een passende opgave uit het oefenboekje, dan zit er altijd minstens één bij.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path


def norm(t):
    t = unicodedata.normalize("NFKD", str(t)).encode("ascii", "ignore").decode().lower()
    return " " + re.sub(r"[^a-z0-9]+", " ", t).strip() + " "


# Woorden die te algemeen zijn om in z'n eentje een begrip te herkennen
ALGEMEEN = {"economische", "economie", "sociale", "belasting", "belastingen", "overheid", "gemeentelijke",
            "collectieve", "nationale", "algemene", "directe", "indirecte", "markt", "product", "prijs"}


def vormen(begrip, extra=()):
    """Zoekvormen van een begrip: de naam, delen rond '/' of '(', een korte stam en
    bij begrippen van meer woorden het kenmerkende woord ("progressief belastingstelsel" -> "progressie")."""
    uit = set()
    for d in re.split(r"[/(),]", begrip) + list(extra):
        d = norm(d).strip()
        if len(d) < 3:
            continue
        uit.add(d)
        woorden = d.split()
        if len(woorden) == 1 and len(d) > 7:
            uit.add(d[:-2])          # stam: "monopolistische" -> "monopolistisc", "subsidie" -> "subsid"
        if len(woorden) > 1:
            for w in woorden:
                if len(w) >= 8 and w not in ALGEMEEN:
                    uit.add(w[:-2] if len(w) > 9 else w)
    return uit


def noemt(tekst, zoek, heel=False):
    """Komt een zoekvorm voor aan het begin van een woord (of, met heel=True, als heel woord)?"""
    t = norm(tekst)
    return any(((" " + z + " ") if heel else (" " + z)) in t for z in zoek)


def verwijzing(r):
    if r["bron"] == "oefenboekje":
        return "Oefenboekje " + str(r["opgave"])
    p = str(r.get("paragraaf") or "")
    h = r.get("hoofdstuk")
    if re.match(r"^\d+\.\d+$", p):                  # Pincode: "5.1"
        return "Boek H%s §%s opg. %s" % (h, p.split(".")[1], r["opgave"])
    if p.startswith("§"):                            # PE: "§1"
        return "Boek H%s %s opg. %s" % (h, p, r["opgave"])
    if r.get("soort") == "examentraining" or p.lower().startswith("naar het examen"):
        return "Boek %s opg. %s" % ((("H%s " % h) if h else "") + "examentraining", r["opgave"])
    return "Boek H%s %s opg. %s" % (h, p.lower(), r["opgave"])


def hoofdnummer(r):
    return (r["bron"], r.get("hoofdstuk"), r.get("paragraaf"), re.match(r"\d+", str(r["opgave"])).group(0))


def main():
    pad_b, pad_i = Path(sys.argv[1]), Path(sys.argv[2])
    onderwerpen = json.loads(Path(sys.argv[3]).read_text(encoding="utf-8"))["onderwerpen"] if len(sys.argv) > 3 else []
    data = json.loads(pad_b.read_text(encoding="utf-8"))
    rijen = [r for r in json.loads(pad_i.read_text(encoding="utf-8"))["rijen"] if r.get("stof", True)]
    rijen = [r for r in rijen if str(r.get("paragraaf", "")).lower() not in ("weet je het nog?", "rekenen")]
    # Bevat de index meer hoofdstukken dan deze begrippenlijst (Pincode: hele boek), blijf dan binnen
    # de eigen hoofdstukken. Examentraining zonder hoofdstuk mag bij PE wel mee.
    eigen = {str(b.get("hoofdstuk")) for b in data["begrippen"]}
    if any(str(r.get("hoofdstuk")) not in eigen | {"None"} for r in rijen):
        rijen = [r for r in rijen if str(r.get("hoofdstuk")) in eigen]
    # Hoe vaak komt een zoekvorm voor? Te algemene vormen (in meer dan 6% van de opgaven) tellen
    # in de omschrijving niet mee, alleen via de begrippen of het onderwerp van de opgave.
    alle = [norm(r.get("omschrijving", "")) for r in rijen]
    def algemeen(v): return sum((" " + v) in t for t in alle) > 0.06 * len(alle)

    uitpad = pad_b.with_name(pad_b.name.replace("begrippen-", "opgaven-"))
    oud = json.loads(uitpad.read_text(encoding="utf-8"))["begrippen"] if uitpad.exists() else {}
    for b in data["begrippen"]:
        if oud.get(b["id"], {}).get("vast"):
            b["aanbevolen"] = oud[b["id"]]["opgaven"]
            continue
        zoek_alles = vormen(b["begrip"])
        zoek = {v for v in zoek_alles if not algemeen(v)}
        breed = zoek_alles - zoek          # te algemene vormen: alleen als heel woord, en pas als er niets anders is
        # onderwerpen waar dit begrip onder valt (synoniemen tellen mee)
        mijn_ow = [o for o in onderwerpen if any(zoek & vormen(x) for x in o.get("begrippen", []) + o.get("begrippen_via_presentatie", []))]
        for o in mijn_ow:
            zoek |= {v for s in o.get("synoniemen", []) for v in vormen(s)}
        ow_ids = {o["id"] for o in mijn_ow}
        eigen_h = b.get("hoofdstuk")
        eigen_p = str(b.get("paragraaf") or "")

        kandidaten = []
        for r in rijen:
            score = 0
            if noemt(r.get("omschrijving", ""), zoek):
                score += 6
            if noemt(r.get("begrippen_of_vaardigheid", ""), zoek) or noemt(r.get("begrippen_of_vaardigheid", ""), breed, heel=True):
                score += 5
            if ow_ids & set(r.get("onderwerpen") or []):
                score += 2
            if score < 2:
                continue
            score += {"S": 3, "D": 2, "W": -1}.get(r.get("wds"), 0)
            if r["bron"] == "oefenboekje":
                score += 2
            if r.get("opgegeven"):
                score += 1
            p = str(r.get("paragraaf") or "").lower()
            if "examen" in p or r.get("soort") == "examentraining" or "toepassen" in p:
                score += 1
            if "plus" in p:
                score -= 1
            if eigen_p and p == eigen_p.lower():
                score += 2
            elif eigen_h and str(r.get("hoofdstuk")) == str(eigen_h):
                score += 1
            kandidaten.append((score, r))

        if not kandidaten and breed:
            for r in rijen:
                if noemt(r.get("omschrijving", ""), breed, heel=True):
                    kandidaten.append((4 + {"S": 3, "D": 2, "W": -1}.get(r.get("wds"), 0) +
                                       (2 if eigen_p and str(r.get("paragraaf") or "").lower() == eigen_p.lower() else 0), r))
        kandidaten.sort(key=lambda x: -x[0])
        # Minstens één opgave uit het oefenboekje als die er is: haal de beste naar voren (op plek 2)
        ob = [k for k in kandidaten if k[1]["bron"] == "oefenboekje"]
        if ob and ob[0] not in kandidaten[:3]:
            kandidaten.remove(ob[0]); kandidaten.insert(1, ob[0])
        gekozen, gezien = [], set()
        for score, r in kandidaten:
            k = hoofdnummer(r)
            if k in gezien:
                continue
            gezien.add(k)
            gekozen.append({"ref": verwijzing(r), "blz": r.get("blz"), "wat": r.get("omschrijving", "")})
            if len(gekozen) == 3:
                break
        b["aanbevolen"] = gekozen

    j = lambda x: json.dumps(x, ensure_ascii=False)
    regels = ['{', ' "module": %s,' % j(data["module"]),
              ' "uitleg": "Aanbevolen opgaven per begrip. Pas gerust aan en zet dan vast op true.",', ' "begrippen": {']
    regels.append(",\n".join('  %s: {"begrip": %s, "vast": %s, "opgaven": %s}' % (
        j(b["id"]), j(b["begrip"]), "true" if oud.get(b["id"], {}).get("vast") else "false", j(b["aanbevolen"]))
        for b in data["begrippen"]))
    regels += [" }", "}"]
    uitpad.write_text("\n".join(regels) + "\n", encoding="utf-8")
    print("geschreven:", uitpad.name)
    zonder = [b["begrip"] for b in data["begrippen"] if not b.get("aanbevolen")]
    print(f"{len(data['begrippen'])} begrippen, {len(zonder)} zonder aanbevolen opgave" + (": " + ", ".join(zonder) if zonder else ""))


if __name__ == "__main__":
    main()
