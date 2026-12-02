// ============================================================================
// Oefenmateriaal — inhoud
// ============================================================================
// Nieuw materiaal toevoegen? Zet het HTML-bestand in de map "oefenmateriaal"
// en voeg bij de juiste klas hieronder een regel toe tussen de blokhaken [ ]:
//
//     { titel: "Naam die de leerling ziet", bron: "oefenmateriaal/mijn-spel.html" }
//
// "bron" is het pad naar het bestand, of een volledige https-link naar een
// spel dat ergens anders online staat. De rest gaat vanzelf.
// ----------------------------------------------------------------------------
var KEUZE_DATA = [
  { niveau: "Mavo", klassen: [
    { naam: "3 mavo", items: [] },
    { naam: "4 mavo", items: [] }
  ] },
  { niveau: "Havo", klassen: [
    { naam: "4 havo eco", items: [
      { titel: "EU-spel", bron: "oefenmateriaal/eu-spel/index.html" },
      { titel: "Elasticiteiten sloten", bron: "oefenmateriaal/elasticiteiten-sloten.html" }
    ] }
  ] },
  { niveau: "Vwo", klassen: [
    { naam: "4 vwo beco", items: [] }
  ] }
];
var KEUZE_LEEG = "Nog geen oefenmateriaal. Dit vullen we aan zodra er iets klaarstaat.";
