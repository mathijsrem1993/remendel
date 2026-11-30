# -*- coding: utf-8 -*-
"""Stap 2-3 voor PE-M3: onderwerpen-PE-M3.json maken en elke indexregel koppelen (stof + onderwerpen).
Keuzes 30 november 2026: losse M2-herhaling buiten de stof; residuele vraaglijn buiten de stof (theorie over
meer aanbieders blijft); surplus alleen bij volkomen concurrentie en monopolie; prijszetter bij H1;
niche, O&O, kartelverbod, overstapdrempel en regionaal monopolie buiten de stof; 'opgegeven' staat los van de stof.
Gebruik: python3 koppel_m3.py <index-PE-M3.json in> <uitmap>"""
import json, re, sys, collections

idx = json.load(open(sys.argv[1], encoding="utf-8"))
OUT = sys.argv[2]

# ───────── onderwerpen ─────────
O = [
 ("M3-H1-01", "Concrete en abstracte markt", 1, ["§1"], ["markt", "concrete markt", "abstracte markt"], [], []),
 ("M3-H1-02", "Marktstructuur en concurrentie-intensiteit", 1, ["§1", "§3"], ["marktkenmerk", "marktstructuur", "concurrentie-intensiteit"], [], []),
 ("M3-H1-03", "Toetredingsbarrières", 1, ["§1", "§3"], ["toetredingsdrempel"], [], ["toetredingsbarrière", "octrooi"]),
 ("M3-H1-04", "Homogene en heterogene producten", 1, ["§1", "§3"], ["homogeen product", "heterogeen product", "productdifferentiatie", "mate van productdifferentiatie"], [], ["zwak heterogeen", "gematigd heterogeen", "sterk heterogeen"]),
 ("M3-H1-05", "Marktaandeel berekenen", 1, ["§1", "§3"], ["marktaandeel als percentage van de afzet", "marktaandeel als percentage van de omzet"], [], []),
 ("M3-H1-06", "De marktvormen herkennen", 1, ["§2", "§3"], ["marktvorm", "volkomen concurrentie", "monopolistische concurrentie", "monopolie"], [], []),
 ("M3-H1-07", "Oligopolie en duopolie: homogeen of heterogeen", 1, ["§2", "§3"], ["oligopolie", "duopolie", "homogeen oligopolie", "heterogeen oligopolie"], [], []),
 ("M3-H1-08", "Invloed op de prijs: hoeveelheidsaanpasser en prijszetter", 1, ["§2"], ["hoeveelheidsaanpasser", "prijszetter"], [], []),
 ("M3-H2-01", "Kortetermijn-marktevenwicht bij volkomen concurrentie", 2, ["§1", "§4"], ["kortetermijn-marktevenwicht"], ["MO-lijn = prijslijn", "aanbodlijn als optelsom van MK-lijnen"], []),
 ("M3-H2-02", "Langetermijn-marktevenwicht en toetreding", 2, ["§1", "§4"], ["langetermijn-marktevenwicht"], ["toetreding"], []),
 ("M3-H2-03", "Maximale winst bij monopolie", 2, ["§2", "§4"], [], ["MO-lijn bij monopolie"], []),
 ("M3-H2-04", "Maximale omzet", 2, ["§2"], ["maximale omzet"], [], []),
 ("M3-H2-05", "Marktmacht", 2, ["§2", "§4"], ["marktmacht"], [], []),
 ("M3-H2-06", "Prijsdiscriminatie en het afromen van het consumentensurplus", 2, ["§2", "§4"], ["prijsdiscriminatie", "marktsegment", "arbitrage", "afromen van het consumentensurplus"], [], []),
 ("M3-H2-07", "Meer aanbieders: gevolgen voor prijs en surplus", 2, ["§3", "§4"], [], [], []),
 ("M3-H2-08", "Surplus, welvaartsverlies en efficiëntie", 2, ["§1", "§2", "§4"], ["welvaartsverlies", "efficiënte marktvorm"], [], ["efficiënt marktevenwicht"]),
 ("M3-H3-01", "Marktfalen en vrije marktwerking", 3, ["§1", "§2"], ["marktfalen", "vrije marktwerking"], [], ["vrijemarktwerking"]),
 ("M3-H3-02", "Externe effecten", 3, ["§1", "§4"], ["extern effect", "negatief extern effect", "positief extern effect"], [], []),
 ("M3-H3-03", "Collectieve goederen", 3, ["§1"], ["collectief goed", "niet-uitsluitbaar", "niet-rivaliserend"], [], []),
 ("M3-H3-04", "Quasi-collectieve goederen", 3, ["§1", "§3"], ["quasi-collectief goed"], [], []),
 ("M3-H3-05", "Kartels en prijsafspraken", 3, ["§2", "§4"], ["kartel", "kartelafspraak", "prijsafspraak"], [], []),
 ("M3-H3-06", "Economische machtspositie en fusies", 3, ["§2"], ["economische machtspositie", "fusie"], [], ["overname"]),
 ("M3-H3-07", "Mededingingswet en toezichthouders", 3, ["§2"], ["Mededingingswet", "toezichthouder", "ACM (Autoriteit Consument & Markt)", "AFM (Autoriteit Financiële Markten)"], [], ["ACM", "AFM"]),
 ("M3-H3-08", "Maximum- en minimumprijs", 3, ["§3", "§4"], ["prijsregulering", "maximumprijs", "minimumprijs"], [], ["minimumloon", "vaste boekenprijs"]),
 ("M3-H3-09", "Vraag- en aanbodoverschot bij prijsregulering", 3, ["§3", "§4"], ["vraagoverschot", "aanbodoverschot"], [], []),
 ("M3-H3-10", "Productiequotum", 3, ["§3", "§4"], ["productiequotum"], [], []),
 ("M3-H3-11", "Accijns en heffingen", 3, ["§3", "§4"], ["accijns"], ["belastingopbrengst"], ["heffing", "btw"]),
 ("M3-H3-12", "Subsidie", 3, ["§3", "§4"], ["subsidie"], [], []),
]
CODES = {o[0] for o in O}

# ───────── koppeling: per sectie "opgave:codes", codes kort (1-02 = M3-H1-02), X = buiten de stof ─────────
K = {
 ("L", 1, "§1"): "1a:1-01 1b:1-03 1c:1-01 2-I:1-01 2-II:1-04,1-02 2-III:1-02 2-IV:1-03 2-V:X 3a:X 3b:1-02 3c:1-02 4a:1-03 4b:1-03 4c:1-03,1-02 5a:1-01 5b:1-01 6a:1-03 6b:1-03,1-02 7a:1-04 7b:1-04 8a:1-02,1-04 8b:1-02 8c:1-02 9a:1-03 9b:1-02 9c:1-04 9d:1-02 9e:1-02 10a:1-04 10b:1-04 10c:1-04 10d:1-04,1-02",
 ("L", 1, "§2"): "1-I:1-06 1-II:1-06 1-III:1-06 1-IV:1-07 1-V:1-07 2:1-06 3a:1-03 3b:1-06 4:1-06 5a:1-01 5b:1-02 5c:1-04 5d:1-08 5e:1-06 6a:1-02 6b:1-07 6c:1-07 6d:1-07 6e:1-02 7a:X 7b:X 7c:X 8a:1-02 8b:1-04 8c:1-06 8d:1-06 9a:1-04 9b:1-04 9c:X 9d:X 9e:X 10a:X 10b:X 10c:X 10d:X 10e:X 10f:1-06",
 ("L", 1, "§3"): "1a:1-02 1b:1-04 1c:1-06 2a:1-04 2b:1-04 2c:1-04 2d:1-04 3a:1-04 3b:1-06 3c:X 3d:X 3e:1-02 3f:1-02 4a:1-02 4b:1-02 4c:1-02 4d:1-02 4e:1-02 4f:1-02 5a:1-07 5b:1-07 5c:1-02 6a:1-04 6b:1-05 6c:1-05 6d:1-05 6e:1-07 6f:1-05 6g:1-05 6h:1-05 6i:1-05 7a:1-06 7b:1-04 7c:1-02 7d:1-02 8a:1-06 8b:1-04 8c:1-07 8d:1-06 8e:1-06 8f:1-06 9a:1-01 9b:1-02 9c:1-04 9d:1-06 9e:1-06 10a:1-01 10b:1-01 10c:1-07 10d:1-02 10e:1-02",
 ("L", 2, "§1"): "1a:1-01 1b:X 1c:1-02 2-I:2-01 2-II:2-02 2-III:2-02 2-IV:2-02 2-V:2-01 3a:2-01 3b:2-02 4a:2-01 4b:2-01 4c:2-02 4d:2-02 4e:2-02 5a:2-08 5b:2-08 5c:2-08 6a:1-02 6b:1-02 6c:1-02 6d:1-02 7a:2-01 7b:2-01 7c:2-01 7d:2-01 7e:2-01 7f:2-02 7g:2-01 8a:1-06 8b:2-08 8c:2-02 8d:2-02 8e:2-02 8f:2-02 8g:2-02 8h:2-02 8i:2-08 9a:1-02 9b:1-02 10a:2-01 10b:2-01 10c:2-01 10d:2-01 10e:2-01 10f:2-01 10g:2-01 10h:2-08 10i:2-01 10j:2-01 10k:2-02 10l:2-02 10m:2-02 10n:2-02 10o:2-02 10p:2-02 10q:2-08",
 ("L", 2, "§2"): "1-I:1-06 1-II:2-03 1-III:2-06 1-IV:2-08 1-V:2-06 2a:2-03 2b:2-03 2c:2-03 2d:2-03 3a:2-03 3b:2-03 3c:2-08 4a:2-03 4b:2-03 4c:2-03 4d:2-03 4e:X 4f:2-08 5a:1-03 5b:1-08 5c:2-08 5d:1-03 6a:2-06 6b:2-06 6c:2-06 6d:2-06 6e:2-06 6f:2-06 7a:2-06 7b:2-06 7c:2-06 7d:2-06 7e:2-06 7f:2-06 8a:2-06 8b:2-03 8c:2-03 8d:2-03 8e:2-06 8f:2-06 8g:2-03 8h:2-06 9a:2-06 9b:2-06 9c:2-06 9d:2-06 9e:2-06 10a:2-03 10b:2-03 10c:2-03 10d:2-03 10e:2-03,2-08 10f:2-02 10g:2-02,2-08 10h:2-08",
 ("L", 2, "§3"): "1-I:X 1-II:1-06 1-III:X 1-IV:2-07 1-V:1-07 2a:X 2b:2-02 3a:X 3b:2-07 4a:X 4b:X 4c:2-07 5a:1-01 5b:1-06 6a:2-03 6b:2-03 6c:2-03 6d:2-03,2-08 6e:X 6f:X 6g:X 6h:X 7a:2-08 7b:1-02 8a:X 8b:X 8c:X 8d:X 8e:1-06 9a:X 9b:X 9c:X 9d:X 9e:X 9f:X 9g:X 9h:X 9i:X 9j:X 9k:2-06 10a:X 10b:1-06 10c:1-06 10d:2-07",
 ("L", 2, "§4"): "1a:1-01 1b:X 1c:1-07 2a:1-06 2b:1-06 2c:1-07 3a:1-06 3b:X 3c:X 3d:X 4a:2-02 4b:2-02 4c:2-02 4d:2-02 4e:2-02 4f:2-03 4g:2-03 4h:2-08 5a:1-03 5b:1-07 5c:3-06 5d:2-05 5e:2-07 5f:1-02 6a:1-01 6b:1-01 6c:1-05 6d:1-05 6e:1-06 7a:2-03 7b:2-03 7c:2-03 7d:2-03 7e:2-08 7f:X 7g:X 7h:X 7i:X 7j:X 7k:X 8a:2-01 8b:2-01 8c:2-01 8d:2-01 8e:2-01 8f:2-01 8g:2-08,2-02 8h:2-02 8i:2-02 8j:2-08 8k:X 8l:2-08,2-05 9a:2-06 9b:2-06 9c:2-06 9d:2-06 9e:2-06 9f:2-06 10a:1-01 10b:1-03 10c:1-02 10d:1-02 10e:1-02 10f:3-01",
 ("L", 3, "§1"): "1a:1-02 1b:3-08 1c:3-08 2-I:3-01 2-II:3-02 2-III:X 2-IV:3-03 2-V:3-02 3a:2-05 3b:2-08 3c:3-01 3d:2-05 4a:3-02 4b:3-02 4c:3-02 4d:3-02 4e:3-02 5a:2-03 5b:2-03 5c:X 5d:X 5e:3-02 5f:X 5g:X 6a:3-02 6b:X 6c:3-02 6d:3-02 7a:X 7b:X 7c:X 7d:X 7e:X 8a:3-03 8b:3-03 9a:3-03 9b:3-03 9c:3-03 9d:3-03 10a:3-04,3-03 10b:3-04,3-03",
 ("L", 3, "§2"): "1-I:3-06 1-II:3-06 1-III:3-07 1-IV:3-05 1-V:3-01 2a:3-05 2b:3-05 2c:3-05 2d:3-05 2e:3-05 2f:3-05 3a:3-05 3b:3-05 3c:3-05 4a:1-07 4b:3-05 4c:3-05 4d:3-05 5a:3-06 5b:3-06 5c:3-06 5d:3-06 6a:X 6b:3-06 6c:3-06 6d:2-03 6e:3-06 7a:1-01 7b:1-07 7c:3-06 7d:3-06 7e:3-06 8a:3-06 8b:3-06 8c:3-06 8d:3-06 9a:3-06 9b:3-06 9c:3-06 9d:3-06 10a:1-01 10b:1-01 10c:3-07 10d:3-07 10e:3-07",
 ("L", 3, "§3"): "1-I:3-08 1-II:X 1-III:3-10 1-IV:3-12 1-V:3-04 2a:3-08 2b:3-08 2c:3-08 2d:3-08 2e:3-08 2f:3-08 3a:1-03 3b:1-06 3c:1-02 3d:3-08 3e:1-02 4a:3-08 4b:3-09 4c:3-08 4d:3-08 4e:3-08 4f:3-08 4g:3-08 5a:3-08 5b:3-08 6a:3-10 6b:3-10 6c:3-10 6d:3-10 6e:3-10 6f:3-10 7a:3-11 7b:3-11 7c:3-04 7d:3-11 8a:3-11 8b:3-11 8c:3-11 8d:3-11 8e:X 8f:X 9a:2-03 9b:2-03 9c:2-03 9d:2-03 9e:3-11 9f:3-11 9g:3-11 9h:X 10a:3-03 10b:3-02 10c:3-04 10d:3-04 10e:3-12",
 ("L", 3, "§4"): "1a:3-08 1b:3-09 1c:3-08 1d:3-08 2a:X 2b:X 2c:3-02 2d:X 2e:X 2f:3-02 2g:3-02 3a:3-02 3b:3-02 3c:3-02 3d:3-02 3e:3-02 4a:2-03 4b:2-03 4c:2-03 4d:X 4e:X 4f:X 4g:X 5a:X 5b:X 5c:3-11 5d:X 5e:X 5f:X 6a:3-02 6b:3-12 6c:3-12 6d:X 6e:3-12 6f:3-12 6g:3-12 6h:3-12 6i:X 7a:3-08 7b:3-08 7c:3-08 7d:3-08 7e:3-10 7f:3-11 8a:2-02 8b:2-02 8c:2-02,2-08 8d:3-11 8e:3-11 8f:3-11 8g:X 9a:1-07 9b:3-05 9c:3-05 9d:3-05 9e:3-02 9f:3-05 10a:X 10b:2-03 10c:2-03 10d:2-01 10e:3-11 10f:3-11 10g:3-11 10h:X",
 ("L", None, "Naar het examen"): "1:1-06 2:3-03 3:X 4:3-08 5:3-09 6:X 7:X 8:1-05 9:3-06 10:3-06 11:1-02 12:1-06,1-04 13:X 14:2-03 15:2-08 16:X 17:2-06",
 ("O", "herhaling M2"): "1:1-06 2:1-06 3a:X 3b:X 3c:X 4a:X 4b:X 4c:X 4d:X 5:2-01,2-02 6a:X 6b:X 6c:X 6d:X 6e:X 6f:X 6g:X 7:X",
 ("O", "2.1 Volkomen concurrentie"): "8a:2-01 8b:2-01 8c:1-06 8d:2-01 8e:2-08 8f:2-02 9a:2-01 9b:1-08 9c:2-01 9d:2-01 9e:2-01 9f:2-01 9g:1-08 10a:2-01 10b:2-01 10c:2-01 10d:2-01 11a:2-01 11b:2-01 11c:2-02 11d:2-02 11e:X 11f:1-08 12a:2-01 12b:2-01 12c:2-01 12d:2-01 12e:2-02 13a:2-01 13b:2-01 13c:2-01",
 ("O", "2.2 Monopolie"): "14a:2-03 14b:2-03 14c:2-03 14d:2-04 14e:2-06 14f:2-06 14g:2-08 15a:2-03 15b:2-03 15c:2-03 15d:1-03 15e:2-07 16a:2-03 16b:X 16c:2-03 16d:2-05 16e:2-06 16f:2-06 17a:2-03 17b:2-03 17c:2-03 17d:2-03 17e:3-02,3-12 18a:2-03 18b:2-03 18c:2-04 18d:2-07 18e:2-07,1-04",
 ("O", "gemengd H2"): "19a:2-03 19b:1-03 19c:1-04 19d:2-04 19e:2-04 19f:2-03 19g:2-08 19h:2-03 19i:2-08 19j:2-04 19k:2-07 20a:2-01 20b:2-02 20c:2-08 21a:2-03 21b:2-03 22a:2-01",
 ("O", "gemengd H3"): "23a:2-01 23b:2-01 23c:1-05 23d:3-08 23e:3-08 23f:3-09",
}
MAP = {}
for k, s in K.items():
    for item in s.split():
        opg, codes = item.split(":")
        MAP[k + (opg,)] = None if codes == "X" else [f"M3-H{c}" for c in codes.split(",")]

def sleutel(r):
    return ("L", r["hoofdstuk"], r["paragraaf"], r["opgave"]) if r["bron"] == "lesboek" else ("O", r["sectie"], r["opgave"])

gebruikt = set()
for r in idx["rijen"]:
    k = sleutel(r)
    if k not in MAP: raise SystemExit(f"geen koppeling voor {k}")
    gebruikt.add(k)
    c = MAP[k]
    r["stof"] = c is not None
    r["onderwerpen"] = c or []
    for code in r["onderwerpen"]:
        if code not in CODES: raise SystemExit(f"onbekende code {code} bij {k}")
over = set(MAP) - gebruikt
if over: raise SystemExit(f"koppelingen zonder regel: {sorted(over)[:10]}")

# ───────── buiten de toetsstof: redenen per regel ─────────
REDEN = {
 "Onafhankelijke producten": ("H1 §2 blz. 19 t/m 24", "Studiewijzer: slaan we over", [("L",1,"§1","2-V"),("L",1,"§2","9c"),("L",1,"§2","9d"),("L",1,"§2","9e"),("L",2,"§4","1b")]),
 "Prijs- en inkomenselasticiteit (stof M2)": ("H1 §2, H3 §4, Naar het examen", "Losse M2-herhaling; M3-proefwerk toetst alleen M3", [("L",1,"§2",o) for o in ["7a","7b","7c","10a","10b","10c","10d","10e"]] + [("L",3,"§4","5a"),("L",3,"§4","5b"),("L",None,"Naar het examen","16")]),
 "Overige M2-herhaling (vraag en aanbod, kosten, break-even)": ("verspreid", "Losse M2-herhaling; M3-proefwerk toetst alleen M3", [("L",1,"§1","3a"),("L",2,"§1","1b")] + [("L",2,"§4","3b"),("L",2,"§4","3c"),("L",2,"§4","3d"),("L",3,"§2","6a"),("L",3,"§4","2a"),("L",3,"§4","2b"),("L",3,"§4","2d"),("L",3,"§4","2e"),("L",3,"§4","6d"),("L",None,"Naar het examen","3"),("L",None,"Naar het examen","6"),("L",None,"Naar het examen","7"),("L",None,"Naar het examen","13")] + [("O","herhaling M2",o) for o in ["3a","3b","3c","4a","4b","4c","4d","6a","6b","6c","6d","6e","6f","6g","7"]] + [("O","2.1 Volkomen concurrentie","11e"),("O","2.2 Monopolie","16b")]),
 "Overstapdrempel": ("H1 §3 blz. 25", "Niet in de begrippenlijst; keuze 30 november", [("L",1,"§3","3c"),("L",1,"§3","3d")]),
 "Residuele vraaglijn en rekenen aan duopolie en monopolistische concurrentie": ("H2 §3 en §4", "Niet in de begrippenlijst; theorie over meer aanbieders blijft wel stof (M3-H2-07)", [("L",2,"§3",o) for o in ["1-I","1-III","2a","3a","4a","4b","6e","6f","6g","6h","9a","9b","9c","9d","9e","9f","9g","9h","9i","9j","10a"]] + [("L",2,"§4",o) for o in ["7g","7h","7i","7j"]]),
 "Regionaal monopolie": ("H2 §3 blz. 71", "Niet in de begrippenlijst; keuze 30 november", [("L",2,"§3",o) for o in ["8a","8b","8c","8d"]]),
 "Lernerindex en relatieve efficiëntie": ("H2 §2 en §4", "Studiewijzer: Lernerindex weglaten; relatieve efficiëntie rekent ook met duopolie", [("L",2,"§2","4e"),("L",2,"§4","7f"),("L",2,"§4","7k"),("L",2,"§4","8k")]),
 "Maatschappelijke vraag en maatschappelijke productiekosten": ("H3 §1 en §4", "Studiewijzer: overslaan", [("L",3,"§1",o) for o in ["2-III","5c","5d","5f","5g","6b","7a","7b","7c","7d","7e"]] + [("L",3,"§4",o) for o in ["4d","4e","4f","4g","5d","5e"]]),
 "Afwentelingspercentage": ("H3 §3 en §4", "Studiewijzer: overslaan", [("L",3,"§3","1-II"),("L",3,"§3","9h"),("L",3,"§4","5f"),("L",3,"§4","6i"),("L",3,"§4","8g"),("L",3,"§4","10a"),("L",3,"§4","10h")]),
 "Belastingontwijking door multinationals": ("H3 §3 blz. 128", "Geen M3-begrip", [("L",3,"§3","8e"),("L",3,"§3","8f")]),
}
blz = {sleutel(r): r.get("blz") for r in idx["rijen"]}
toegewezen = collections.Counter()
for lab, (_, _, keys) in REDEN.items():
    for k in keys:
        if k not in MAP: raise SystemExit(f"reden verwijst naar onbekende regel {k}")
        if MAP[k] is not None: raise SystemExit(f"reden voor regel met stof: {k}")
        toegewezen[k] += 1
for k, c in MAP.items():
    if c is None and toegewezen[k] != 1: raise SystemExit(f"buiten-stofregel zonder (unieke) reden: {k} ({toegewezen[k]})")

def raakt(keys):
    """Vaste schrijfwijze: opgave (blz), per paragraaf, gescheiden door een punt in het midden; drie of meer
    opeenvolgende deelvragen van dezelfde opgave op dezelfde pagina worden samengetrokken met t/m."""
    per = collections.OrderedDict()
    for k in keys:
        sec = (k[2] if k[1] else k[2]) if k[0] == "L" else f"boekje {k[1]}"
        per.setdefault(sec, []).append(k)
    delen = []
    for sec, ks in per.items():
        items, i = [], 0
        while i < len(ks):
            m = re.fullmatch(r"(\d+)([a-z])", ks[i][-1]); j = i
            if m:
                while j + 1 < len(ks):
                    m2 = re.fullmatch(r"(\d+)([a-z])", ks[j + 1][-1])
                    if not (m2 and m2.group(1) == m.group(1) and ord(m2.group(2)) == ord(re.fullmatch(r"(\d+)([a-z])", ks[j][-1]).group(2)) + 1
                            and blz.get(ks[j + 1]) == blz.get(ks[i])): break
                    j += 1
            pg = f" ({blz[ks[i]]})" if ks[i][0] == "L" and blz.get(ks[i]) else ""
            if j - i >= 2: items.append(f"{ks[i][-1]} t/m {ks[j][-1]}{pg}"); i = j + 1
            else: items.append(f"{ks[i][-1]}{pg}"); i += 1
        delen.append(f"{sec}: {', '.join(items)}")
    return " · ".join(delen)

# ───────── onderwerpen-bestand met afgeleide velden ─────────
rows = idx["rijen"]
onderwerpen = []
for code, label, h, pars, begr, pres, syn in O:
    rr = [r for r in rows if code in r["onderwerpen"]]
    onderwerpen.append({"id": code, "label": label, "hoofdstuk": h, "paragrafen": pars, "begrippen": begr,
                        "begrippen_via_presentatie": pres, "synoniemen": syn,
                        "wds": [w for w in "WDS" if any(r["wds"] == w for r in rr)], "aantal_opgaven": len(rr)})
_HFD_ONGEBRUIKT = {"Onafhankelijke producten": 1, "Prijs- en inkomenselasticiteit (stof M2)": None, "Overige M2-herhaling (vraag en aanbod, kosten, break-even)": None, "Overstapdrempel": 1, "Residuele vraaglijn en rekenen aan duopolie en monopolistische concurrentie": 2, "Regionaal monopolie": 2, "Lernerindex en relatieve efficiëntie": 2, "Maatschappelijke vraag en maatschappelijke productiekosten": 3, "Afwentelingspercentage": 3, "Belastingontwijking door multinationals": 3}
def hoofdstuk_van(k):
    return k[1] if k[0] == "L" else None
BUITEN = []
for lab, (waar, rd, keys) in REDEN.items():
    groepen = collections.OrderedDict()
    for k in keys: groepen.setdefault(hoofdstuk_van(k), []).append(k)
    for h, ks in groepen.items():
        pars = list(collections.OrderedDict.fromkeys(k[2] if k[0] == "L" else "oefenboekje" for k in ks))
        bl = sorted({blz[k] for k in ks if k[0] == "L" and blz.get(k)})
        plaats = ", ".join(pars) + (f", blz. {bl[0]}" + (f" t/m {bl[-1]}" if len(bl) > 1 else "") if bl else "")
        BUITEN.append({"hoofdstuk": h, "label": lab, "waar": plaats, "reden": rd, "raakt": raakt(ks), "advies": "Buiten de stof laten"})
BUITEN.sort(key=lambda b: (b["hoofdstuk"] is None, b["hoofdstuk"] or 0))
onderwerpen_json = {
  "boek": {"id": "PE-M3", "titel": "Praktische Economie · Module 3: Markt en overheid", "niveau": "4 havo",
           "toetsstofcriterium": "De begrippenlijst per hoofdstuk uit het oefenboekje 4H Module 3 (versie 30 november 2026), aangevuld met begrippen die via de presentatie worden behandeld. Losse herhaling van Module 2 hoort niet bij de toetsstof van M3.",
           "status": "ontwerp 30 november 2026; koppeling ter controle bij de docent"},
  "onderwerpen": onderwerpen,
  "buiten_toetsstof": BUITEN,
  "aandachtspunten": [
    {"betreft": "M3-H2-03 Maximale winst bij monopolie", "toelichting": "Geen begrip uit de begrippenlijst; het grootste rekenonderwerp van de module (MO-lijn afleiden, MO = MK, prijs aflezen, winst berekenen)."},
    {"betreft": "M3-H2-07 Meer aanbieders: gevolgen voor prijs en surplus", "toelichting": "Geen begrip uit de begrippenlijst. Alleen de theorie (wat gebeurt er met prijs, CS en PS); het rekenwerk met de residuele vraaglijn valt buiten de stof."},
    {"betreft": "M3-H2-06 Prijsdiscriminatie", "toelichting": "Afromen van het consumentensurplus is hier ondergebracht: het kwam maar in twee opgaven los voor."},
    {"betreft": "M3-H2-08 Surplus", "toelichting": "Surplus telt alleen bij volkomen concurrentie en monopolie (keuze 30 november); surplus bij duopolie valt buiten de stof."},
    {"betreft": "Prijszetter", "toelichting": "Staat in de begrippenlijst bij H2, maar is ondergebracht bij M3-H1-08, samen met hoeveelheidsaanpasser, zoals in het boek (H1 §2)."},
  ],
}
json.dump(onderwerpen_json, open(f"{OUT}/onderwerpen-PE-M3.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
idx["boek"]["status"] = "lesboek en oefenboekje gekoppeld aan onderwerpen-PE-M3.json (ontwerp 30 november 2026)"
idx["legenda"]["stof"] = "true = hoort tot de toetsstof, gemeten aan de begrippenlijst van het oefenboekje 4H Module 3"
json.dump(idx, open(f"{OUT}/index-PE-M3.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)

# ───────── validatie ─────────
print("regels:", len(rows), "stof:", sum(r["stof"] for r in rows), "buiten:", sum(not r["stof"] for r in rows))
alleen = collections.Counter(r["onderwerpen"][0] for r in rows if len(r["onderwerpen"]) == 1)
for o in onderwerpen:
    vlag = "  <-- weinig" if o["aantal_opgaven"] < 5 or alleen[o["id"]] < 4 else ("  <-- veel" if o["aantal_opgaven"] > 30 else "")
    print(f'{o["id"]} {o["aantal_opgaven"]:3d} totaal, {alleen[o["id"]]:3d} zelfstandig, {"".join(o["wds"]):3s} {o["label"]}{vlag}')

# ───────── controleoverzicht (markdown) ─────────
def plek(r):
    if r["bron"] == "lesboek":
        sec = f"§{r['hoofdstuk']}.{r['paragraaf'][1:]}" if r["hoofdstuk"] else "Naar het examen"
        return sec, f"{r['opgave']} ({r['blz']})"
    return f"boekje {r['sectie']}", r["opgave"]
md = [f"# Onderwerpen Praktische Economie · Module 3 · controleoverzicht", "",
      f"Gegenereerd uit index-PE-M3.json en onderwerpen-PE-M3.json. {len(rows)} opgaveregels, waarvan {sum(r['stof'] for r in rows)} toetsstof en {sum(not r['stof'] for r in rows)} erbuiten. {len(onderwerpen)} codes.", "",
      "| Code | Onderwerp | Begrippen | WDS | Opg. | Alleen |", "|---|---|---|---|---|---|"]
for o in onderwerpen:
    b = ", ".join(o["begrippen"] + [f"({x})" for x in o["begrippen_via_presentatie"]]) or "—"
    md.append(f"| {o['id']} | {o['label']} | {b} | {''.join(o['wds'])} | {o['aantal_opgaven']} | {alleen[o['id']]} |")
md += ["", "*Alleen* = aantal opgaven waarin de code als enige voorkomt; dat bepaalt of een fout aan dit onderwerp kan worden toegeschreven.", "", "## Opgaven per onderwerp", ""]
for o in onderwerpen:
    per = collections.OrderedDict()
    for r in rows:
        if o["id"] in r["onderwerpen"]:
            sec, t = plek(r); per.setdefault(sec, []).append(t)
    md += [f"### {o['id']} · {o['label']}", "", " · ".join(f"{s}: {', '.join(v)}" for s, v in per.items()), ""]
md += ["## Buiten de toetsstof", "", "| H | Onderwerp of begrip | Waarom | Raakt opgaven |", "|---|---|---|---|"]
for b in BUITEN:
    md.append(f"| {b['hoofdstuk'] or '–'} | {b['label']} | {b['reden']} | {b['raakt']} |")
md += ["", "## Aandachtspunten", ""] + [f"**{a['betreft']}** · {a['toelichting']}" + "\n" for a in onderwerpen_json["aandachtspunten"]]
open(f"{OUT}/controleoverzicht-PE-M3.md", "w", encoding="utf-8").write("\n".join(md))
