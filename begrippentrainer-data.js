// ============================================================================
// Begrippentrainer — inhoud van het keuzemenu
// ============================================================================
// Nieuwe module toevoegen? Zet het bestand begrippen-<code>.json in de hoofdmap
// (gemaakt met scripts/begrippen-uit-oefenboekje.py) en voeg bij de juiste klas
// een regel toe tussen de blokhaken [ ]:
//
//     { titel: "Module 4: ...", module: "PE-M4" }
//
// Pincode (mavo) werkt per paragraaf: gebruik scripts/begrippen-pincode-h5h6.py als voorbeeld.
// Een directe link naar een module: begrippentrainer.html?module=PE-M3
// ----------------------------------------------------------------------------
var KEUZE_DATA = [
  { niveau: "Mavo", klassen: [
    { naam: "3 mavo", items: [] },
    { naam: "4 mavo", items: [
      { titel: "Hoofdstuk 5 en 6: Overheid en belasting", module: "PIN-H5-H6" }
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
