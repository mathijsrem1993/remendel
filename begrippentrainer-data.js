// ============================================================================
// Begrippentrainer — inhoud van het keuzemenu
// ============================================================================
// Nieuwe module toevoegen? Zet het bestand begrippen-<code>.json in de hoofdmap
// (gemaakt met scripts/begrippen-uit-oefenboekje.py) en voeg bij de juiste klas
// een regel toe tussen de blokhaken [ ]:
//
//     { titel: "Module 4: ...", module: "PE-M4" }
//
// Pincode (mavo) werkt per paragraaf: gebruik scripts/begrippen-pincode-h4.py of -h1h3.py als voorbeeld.
// Bevat een bestand meer hoofdstukken, dan kun je per hoofdstuk een menu-item maken met hoofdstuk: 5.
// De voortgang blijft dan van het hele bestand (een directe link: ?module=PIN-H5-H6&h=5).
// Een directe link naar een module: begrippentrainer.html?module=PE-M3
// ----------------------------------------------------------------------------
var KEUZE_DATA = [
  { niveau: "Mavo", klassen: [
    { naam: "3 mavo", items: [] },
    { naam: "4 mavo", items: [
      { titel: "Hoofdstuk 1: Inkomen en welvaart", module: "PIN-H1" },
      { titel: "Hoofdstuk 2: Geld genoeg?", module: "PIN-H2" },
      { titel: "Hoofdstuk 3: Ben jij ondernemend?", module: "PIN-H3" },
      { titel: "Hoofdstuk 4: Werk aan de winkel!", module: "PIN-H4" },
      { titel: "Hoofdstuk 5: Hoe werkt de overheid?", module: "PIN-H5-H6", hoofdstuk: 5 },
      { titel: "Hoofdstuk 6: Iedereen betaalt belasting", module: "PIN-H5-H6", hoofdstuk: 6 }
    ] }
  ] },
  { niveau: "Havo", klassen: [
    { naam: "4 havo eco", items: [
      { titel: "Module 3: Markt en overheid", module: "PE-M3" }
    ] }
  ] },
  { niveau: "Vwo", klassen: [
    { naam: "4 vwo beco", items: [] }
  ] }
];
var KEUZE_LEEG = "Nog geen begrippentrainer voor deze klas. Die komt eraan.";
