# Google Formulieren voor de begrippentrainer

De begrippentrainer gebruikt twee Google Formulieren. Allebei zijn ze optioneel: zolang ze niet zijn ingesteld,
werkt de trainer gewoon, alleen zonder deze twee functies.

| Formulier | Waarvoor | Zonder dit formulier |
|---|---|---|
| Voortgang | leerling krijgt een nummer van 5 cijfers en neemt daarmee zijn voortgang mee naar een andere computer | leerling krijgt een code van 16 tekens |
| Meldingen | "Klopt er iets niet?" bij elk begrip | knop staat niet in beeld |

Gebruik een **eigen Google-account** (geen schoolaccount dat delen buiten school blokkeert).
Leerlingen hoeven nergens in te loggen.

---

## 1. Formulier Voortgang (ongeveer 10 minuten)

1. Maak een nieuw formulier: **Begrippentrainer: voortgang**.
2. Voeg precies **één** vraag toe: **Voortgang**, type **Kort antwoord**. Voeg geen andere vragen toe.
3. Instellingen > Antwoorden: zet **E-mailadressen verzamelen** uit en **Beperken tot gebruikers in ...** / **Inloggen vereist** uit.
4. Tabblad Antwoorden > **Koppelen aan Spreadsheets** > nieuwe spreadsheet maken.
5. Open die spreadsheet > **Delen** > Algemene toegang: **Iedereen met de link**, rol **Lezer**.
   (De trainer leest hier de voortgang terug. Er staan alleen nummers en codes in, geen namen.)
6. Kopieer uit de adresbalk van de spreadsheet het lange stuk tussen `/d/` en `/edit`. Dat is het **spreadsheet-id**.
7. Terug in het formulier: drie puntjes > **Vooraf ingevulde link ophalen**. Vul bij Voortgang `TEST` in > **Link ophalen** > **Link kopiëren**.
   In de link staat `entry.123456789=TEST`. `entry.123456789` is het **veldnummer**.
   De link begint met `https://docs.google.com/forms/d/e/.../viewform`.

Zet in `begrippentrainer.js` bovenaan (vervang `viewform` door **formResponse**):

```js
var VOORTGANG_GOOGLE = {
  formulier: "https://docs.google.com/forms/d/e/....../formResponse",
  veld: "entry.123456789",
  spreadsheet: "1AbCdEf....."
};
```

Of stuur de vooraf ingevulde link en het spreadsheet-id aan Claude.

**Hoe het werkt.** Na elke oefenronde stuurt de trainer de stand naar het formulier, als regel
`48213|PE-M3|D4CWX4WE1RC22KKR` (nummer, module, code). Op een andere computer zoekt de trainer de nieuwste
regel bij dat nummer op. Opent een leerling de trainer met een nummer, dan haalt de trainer vanzelf de
stand van de andere computer op. De spreadsheet groeit zo met één regel per oefenronde; dat is geen probleem
(een spreadsheet kan miljoenen regels aan). Wil je opschonen: oude regels mag je gewoon verwijderen, zolang
per nummer de nieuwste blijft staan.

## 2. Formulier Meldingen (ongeveer 10 minuten)

1. Maak een nieuw formulier: **Begrippentrainer: meldingen**.
2. Drie vragen: **Module** (kort antwoord), **Begrip** (kort antwoord), **Melding** (alinea).
3. Instellingen > Antwoorden: zet inloggen en e-mailadressen verzamelen uit (zoals hierboven).
4. Drie puntjes > **Vooraf ingevulde link ophalen**. Vul `MODULE`, `BEGRIP` en `MELDING` in > **Link ophalen** > **Link kopiëren**.

```js
var MELD_FORMULIER = {
  url: "https://docs.google.com/forms/d/e/....../viewform",
  velden: { module: "entry.111111111", begrip: "entry.222222222", melding: "entry.333333333" }
};
```

**Een mail bij elke melding:** tabblad Antwoorden > drie puntjes > **E-mailmeldingen ontvangen voor nieuwe antwoorden**.
Bij Antwoorden > **Koppelen aan Spreadsheets** komen alle meldingen ook in een spreadsheet.
