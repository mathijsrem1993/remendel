"""
Begrippenlijst uit een PE-oefenboekje (.docx) omzetten naar begrippen-<MODULE>.json
voor de begrippentrainer (oefenmateriaal/begrippentrainer.html).

Gebruik:
    python scripts/begrippen-uit-oefenboekje.py <oefenboekje.docx> PE-M3 "Markt en overheid"

Wat het doet:
- leest de begrippentabellen (kolommen Begrip | Definitie | Kenmerkende elementen)
  en de hoofdstuktitel die boven elke tabel staat;
- schrijft begrippen-<MODULE>.json in de hoofdmap van de repo;
- bestaat dat bestand al, dan blijven per begrip de handmatige velden
  (elementen, lokkers, volgorde, opgaven, weetje) behouden. Begrip, definitie en
  kenmerken komen opnieuw uit het oefenboekje.
- controleert of elk element nog letterlijk in de (aangescherpte) definitie staat.
  Is dat niet zo, dan meldt het script dat: pas dan de "tekst" van dat element aan.

Handmatige velden per begrip:
  elementen  de kernelementen van de definitie, elk met:
               tekst  letterlijk stuk uit de definitie (wordt het gat in de gatentekst
                      en de knop in de kiesvraag)
               gat    true: dit stuk wordt weggelaten in de gatentekst
               goed   woorden die goed zijn als de leerling dit element typt. Een woord
                      telt ook als het ermee begint ("aanbieder" telt bij "aanbieders").
                      Eindigt het op $, dan moet het precies dat woord zijn.
               fout   woorden die het antwoord fout maken (bijv. "homoge" bij heterogeen)
               chip   (optioneel) andere tekst voor het vakje in het afvinklijstje
               ontkenning (optioneel) true als het element een ontkenning is, zodat "niet ..." telt
  lokkers    foute elementen die in de kiesvraag tussen de goede komen te staan
  volgorde   true: bij overschrijven moeten de elementen in deze volgorde staan
  weetje     de kenmerken herschreven in leerlingtaal; staat inklapbaar onder de definitie
             ("Goed om te weten"). Ontbreekt het, dan toont de trainer de kenmerken zelf.
  tabellen   (optioneel, los van de begrippen) sleeptabellen zoals het overzicht marktvormen; blijven bewaard
  opgaven    opgaven waarin het begrip terugkomt: {"oefenboekje": ["9", "11"], "boek": ["H2 §1 opg. 4"]}
             (gekozen uit index-PE-<module>.json: opgaven binnen de toetsstof die het begrip noemen
             of bij hetzelfde onderwerp horen, opgegeven opgaven eerst)

Het id van een begrip is afgeleid van de naam. Hernoem je een begrip in het
oefenboekje, dan krijgt het een nieuw id: de voortgang van leerlingen voor dat
begrip begint dan opnieuw en de handmatige velden moeten opnieuw worden ingevuld.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import docx

# Kleine correcties op tikfouten in het oefenboekje (links: zoals het in het boekje staat).
CORRECTIES = {
    "Monopplie": "Monopolie",
    "monopolis-tische": "monopolistische",
    "Hoeveelheids-aanpasser": "Hoeveelheidsaanpasser",
    "concurrentie-intensiteit verminderd": "concurrentie-intensiteit vermindert",
    "zijn: Monopolie, oligopolie, dupolie monopolistische": "zijn: monopolie, oligopolie, duopolie, monopolistische",
}


def corrigeer(tekst: str) -> str:
    tekst = re.sub(r"\s+", " ", tekst).strip()
    for fout, goed in CORRECTIES.items():
        tekst = tekst.replace(fout, goed)
    return tekst


def maak_id(begrip: str) -> str:
    s = unicodedata.normalize("NFD", begrip.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"\(.*?\)", "", s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s


def lees_tabellen(pad: Path):
    d = docx.Document(str(pad))
    hoofdstuk = None
    hoofdstukken = []
    begrippen = []
    for el in d.element.body.iterchildren():
        tag = el.tag.split("}")[1]
        if tag == "p":
            tekst = "".join(t.text or "" for t in el.iter() if t.tag.endswith("}t")).strip()
            m = re.match(r"Hoofdstuk\s+(\d+)\s*:\s*(.+)", tekst)
            if m:
                hoofdstuk = (int(m.group(1)), re.sub(r"\s*\d+$", "", m.group(2)).strip())
        elif tag == "tbl":
            tabel = docx.table.Table(el, d)
            kop = [c.text.strip().lower() for c in tabel.rows[0].cells]
            if not kop or kop[0] != "begrip":
                continue
            if hoofdstuk is None:
                raise SystemExit("Begrippentabel zonder hoofdstuktitel erboven.")
            if hoofdstuk not in hoofdstukken:
                hoofdstukken.append(hoofdstuk)
            for rij in tabel.rows[1:]:
                cellen = [corrigeer(c.text) for c in rij.cells]
                if not cellen[0]:
                    continue
                begrippen.append({
                    "id": maak_id(cellen[0]),
                    "hoofdstuk": hoofdstuk[0],
                    "begrip": cellen[0],
                    "definitie": cellen[1] if len(cellen) > 1 else "",
                    "kenmerken": cellen[2] if len(cellen) > 2 else "",
                })
    return hoofdstukken, begrippen


def leesbaar(data) -> str:
    """JSON met één regel per veld en per element, zodat je hem met de hand kunt bijwerken."""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    regels = ["{", f' "module": {j(data["module"])},', f' "titel": {j(data["titel"])},', ' "hoofdstukken": [',
              ",\n".join(f"  {j(h)}" for h in data["hoofdstukken"]), " ],", ' "begrippen": [']
    blokken = []
    for b in data["begrippen"]:
        velden = [f'   "{k}": {j(b[k])}' for k in ("id", "hoofdstuk", "begrip", "definitie", "kenmerken")]
        el = ",\n".join(f"    {j(e)}" for e in b["elementen"])
        velden.append('   "elementen": [\n' + el + "\n   ]" if el else '   "elementen": []')
        if b.get("weetje"):
            velden.append(f'   "weetje": {j(b["weetje"])}')
        velden.append(f'   "lokkers": {j(b["lokkers"])}')
        if b.get("volgorde"):
            velden.append('   "volgorde": true')
        velden.append(f'   "opgaven": {j(b.get("opgaven", {"oefenboekje": [], "boek": []}))}')
        blokken.append("  {\n" + ",\n".join(velden) + "\n  }")
    regels += [",\n".join(blokken), " ]"]
    if data.get("tabellen"):
        regels[-1] += ","
        regels.append(' "tabellen": ' + json.dumps(data["tabellen"], ensure_ascii=False, indent=1).replace("\n", "\n "))
    regels.append("}")
    return "\n".join(regels) + "\n"


def main():
    if len(sys.argv) < 4:
        print(__doc__)
        sys.exit(1)
    bron, module, titel = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
    repo = Path(__file__).resolve().parent.parent
    uit = repo / f"begrippen-{module}.json"

    bestaand, tabellen = {}, None
    if uit.exists():
        oud_bestand = json.loads(uit.read_text(encoding="utf-8"))
        tabellen = oud_bestand.get("tabellen")   # sleeptabellen (bijv. overzicht marktvormen) blijven staan
        for b in oud_bestand["begrippen"]:
            bestaand[b["id"]] = b

    hoofdstukken, begrippen = lees_tabellen(bron)
    ids = [b["id"] for b in begrippen]
    dubbel = {i for i in ids if ids.count(i) > 1}
    if dubbel:
        raise SystemExit(f"Dubbele begrippen: {', '.join(sorted(dubbel))}")

    zonder, kapot, geenweetje = [], [], []
    for b in begrippen:
        oud = bestaand.get(b["id"], {})
        b["elementen"] = oud.get("elementen", [])
        b["lokkers"] = oud.get("lokkers", [])
        if oud.get("volgorde"):
            b["volgorde"] = True
        b["opgaven"] = oud.get("opgaven", {"oefenboekje": [], "boek": []})
        if oud.get("weetje"):
            b["weetje"] = oud["weetje"]
        if b["kenmerken"] and (not oud.get("weetje") or oud.get("kenmerken") != b["kenmerken"]):
            geenweetje.append(b["begrip"])
        if not b["elementen"]:
            zonder.append(b["begrip"])
        for e in b["elementen"]:
            if e["tekst"] not in b["definitie"]:
                kapot.append(f'{b["begrip"]}: "{e["tekst"]}"')

    data = {"module": module, "titel": titel,
            "hoofdstukken": [{"nr": nr, "titel": t} for nr, t in hoofdstukken], "begrippen": begrippen}
    if tabellen:
        data["tabellen"] = tabellen
    uit.write_text(leesbaar(data), encoding="utf-8")

    print(f"{len(begrippen)} begrippen geschreven naar {uit.name}")
    weg = sorted(set(bestaand) - set(ids))
    if weg:
        print("Niet meer in het oefenboekje (verwijderd):", ", ".join(weg))
    if zonder:
        print("Nog zonder elementen (doen nog niet mee in de trainer):", ", ".join(zonder))
    if kapot:
        print("Element staat niet meer letterlijk in de definitie, pas de tekst aan:")
        for k in kapot:
            print("  -", k)
    if geenweetje:
        print("Kenmerken nieuw of gewijzigd, schrijf (opnieuw) een weetje:", ", ".join(geenweetje))


if __name__ == "__main__":
    main()
