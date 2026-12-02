// ============================================================================
// Begrippentrainer — inhoud van het keuzemenu
// ============================================================================
// Nieuwe module toevoegen? Zet het bestand begrippen-<code>.json in de hoofdmap
// (gemaakt met scripts/begrippen-uit-oefenboekje.py) en voeg bij de juiste klas
// een regel toe tussen de blokhaken [ ]:
//
//     { titel: "Module 4: ...", module: "PE-M4" }
//
// Een directe link naar een module: begrippentrainer.html?module=PE-M3
// ----------------------------------------------------------------------------
var KEUZE_DATA = [
  { niveau: "MAVO", klassen: [
    { naam: "3 MAVO", items: [] },
    { naam: "4 MAVO", items: [] }
  ] },
  { niveau: "HAVO", klassen: [
    { naam: "4 HAVO eco", items: [
      { titel: "Module 3: Markt en overheid", module: "PE-M3" }
    ] }
  ] },
  { niveau: "VWO", klassen: [
    { naam: "4 VWO beco", items: [] }
  ] }
];
var KEUZE_LEEG = "Nog geen begrippentrainer voor deze klas. Die komt eraan.";
