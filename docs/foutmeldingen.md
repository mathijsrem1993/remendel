# Foutmeldingen uit de begrippentrainer

Leerlingen kunnen bij elk begrip op **Klopt er iets niet?** klikken. Ze typen wat er niet klopt, en daarna
opent een Google Formulier waarin de module, het begrip en hun melding al zijn ingevuld. Zij klikken alleen op Verzenden.
De meldingen komen in de spreadsheet van het formulier.

Zolang het formulier niet is ingesteld, staat de knop niet in beeld.

## Instellen (eenmalig, ongeveer 10 minuten)

1. Maak een nieuw Google Formulier, bijvoorbeeld "Begrippentrainer: meldingen".
2. Voeg drie vragen toe, alle drie **Kort antwoord** (de derde mag **Alinea** zijn):
   - Module
   - Begrip
   - Melding
3. Zet bij Instellingen > Antwoorden **"Inloggen vereist" / "Beperken tot gebruikers in [school]"** uit,
   anders moeten leerlingen eerst inloggen. Zet "E-mailadressen verzamelen" uit.
4. Klik op de drie puntjes rechtsboven > **Vooraf ingevulde link ophalen**.
   Vul bij de vragen `MODULE`, `BEGRIP` en `MELDING` in en klik op **Link ophalen** > **Link kopiëren**.
5. In die link staan drie stukjes als `entry.123456789=MODULE`. Dat zijn de veldnummers.
6. Zet in `begrippentrainer.js` bovenaan:

```js
var MELD_FORMULIER = {
  url: "https://docs.google.com/forms/d/e/....../viewform",
  velden: { module: "entry.111111111", begrip: "entry.222222222", melding: "entry.333333333" }
};
```

De url is het deel van de link tot en met `viewform` (zonder het `?` en alles daarna).

Bij Antwoorden > **Koppelen aan Spreadsheets** komen alle meldingen in een spreadsheet.
Zet eventueel een e-mailmelding aan (Antwoorden > drie puntjes > E-mailmeldingen ontvangen).
