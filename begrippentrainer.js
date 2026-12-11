// ============================================================================
// Begrippentrainer
// ============================================================================
// Werkwijze per begrip: in je hoofd ophalen, definitie tonen, de kernelementen
// afvinken die je had. Ongeveer 1 op de 5 begrippen is een typvraag: dan vinkt
// de trainer zelf aan wat hij herkent. Mis je een element, dan schrijf je de
// definitie over (lezen, tekst verdwijnt, uit je hoofd typen) en komt het begrip
// later in de sessie terug. Een begrip is geleerd na twee sessies op verschillende
// dagen direct goed (twee sessies op dezelfde dag tellen als één).
// Een sessie bevat altijd alle begrippen van het hoofdstuk (PE) of van de paragraaf (Pincode).
// Na de sessie: door naar de opgaven. Heeft een paragraaf een schema in de data, dan vult de leerling
// dat aan het eind van de sessie in.
//
// Gegevens: begrippen-<module>.json in de hoofdmap.
// Voortgang: alleen in de browser van de leerling (localStorage), geen inlog.
// ----------------------------------------------------------------------------
(function () {
  "use strict";

  var TYPKANS = 0.2;      // deel van de begrippen dat een typvraag is
  var TERUG_NA = 3;       // na overschrijven komt het begrip na zoveel kaarten terug
  var MAX_TERUG = 2;      // zo vaak komt een begrip per sessie hoogstens terug na overschrijven

  // Foutmeldingen gaan naar een Google Formulier. Vul hier de link en de veldnummers in
  // (zie docs/google-formulieren.md). Zolang url leeg is, staat "Klopt er iets niet?" niet in beeld.
  var MELD_FORMULIER = {
    url: "",                                          // ".../forms/d/e/1FAIpQL.../viewform"
    velden: { module: "", begrip: "", melding: "" }   // bijv. "entry.123456789"
  };
  // Voortgang bewaren onder een nummer van 5 cijfers (zie docs/google-formulieren.md).
  // Zolang dit leeg is, krijgt de leerling een code van 16 tekens.
  var VOORTGANG_GOOGLE = {
    formulier: "https://docs.google.com/forms/d/e/1FAIpQLSfusrUxZfPJcw0v0aVFGubMhodv0sVvOEPse10-Du1s28s8Ig/formResponse",
    veld: "entry.1978614545",
    spreadsheet: "1FVAGgpTg2Boj4ei_fKKY23OkFSI4a_iD4QxUL7Bu3L8",   // id van de gekoppelde spreadsheet
    tabblad: "29994006"   // gid van het tabblad met de formulierreacties
  };

  var doos = document.getElementById("trainer");
  if (!doos) return;

  var DATA = null, MODULE = null, st = null, s = null;
  var actie = null, vink = null;          // sneltoetsen voor de huidige kaart
  var cache = {};

  /* ---------------- hulpjes ---------------- */
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function vandaag() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function schud(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  // Eén databestand kan meer hoofdstukken bevatten (PIN-H5-H6). Kiest de leerling in het menu één hoofdstuk,
  // dan toont de trainer alleen dat hoofdstuk (FILTER_H). De voortgang blijft van het hele bestand.
  var FILTER_H = null;
  function hfsten() { return DATA.hoofdstukken.filter(function (h) { return !FILTER_H || h.nr === FILTER_H; }); }
  function titelNu() { return FILTER_H ? (hfsten()[0] || {}).titel || DATA.titel : DATA.titel; }
  function moduleNr() { if (FILTER_H) return "Hoofdstuk " + FILTER_H; if (DATA && DATA.label) return DATA.label; var m = MODULE.match(/M(\d+)/); return m ? "Module " + m[1] : MODULE; }

  /* ---------------- per hoofdstuk of per paragraaf ---------------- */
  // Heeft de data paragrafen (zoals Pincode), dan oefen je per paragraaf. Anders per hoofdstuk (zoals PE).
  function perPar() { return !!(DATA && DATA.hoofdstukken.some(function (h) { return h.paragrafen && h.paragrafen.length; })); }
  function woord() { return perPar() ? "paragraaf" : "hoofdstuk"; }
  function eenheidVan(b) { return perPar() ? b.paragraaf : b.hoofdstuk; }
  function eenheidNaam(e) { return perPar() ? (isVoorkennis(e) ? "Weet je het nog?" : "§" + e) : "hoofdstuk " + e; }
  // Voorkennis ("Weet je het nog?" in Pincode) staat in de data als paragraaf x.0 met voorkennis: true
  function parInfo(e) { var r = null; DATA.hoofdstukken.forEach(function (h) { (h.paragrafen || []).forEach(function (p) { if (p.nr === e) r = p; }); }); return r; }
  function isVoorkennis(e) { var p = parInfo(e); return !!(p && p.voorkennis); }
  function parKop(p) { return p.voorkennis ? p.titel + " (voorkennis)" : "§" + p.nr + " " + p.titel; }
  function schemaVan(e) { return perPar() ? (DATA.schemas || []).filter(function (x) { return x.paragraaf === e; })[0] : null; }
  function ruim() { return !!(DATA && DATA.typfouten === "ruim"); }

  /* ---------------- tekst vergelijken ---------------- */
  function norm(t) {
    var n = String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/&/g, " en ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    return ruim() ? klank(n) : n;
  }
  // Ruim (data: "typfouten": "ruim"): woorden die hetzelfde klinken tellen als gelijk, aan beide kanten.
  // Zo zijn "konkurentie", "acijns", "belastingdinst" en "hij betaald" geen fout meer.
  function klank(n) {
    return n.split(" ").map(function (w) {
      if (w === "niet" || w === "geen") return w;   // ontkenningen blijven herkenbaar
      return w.replace(/ph/g, "f").replace(/ch/g, "\u0001").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/\u0001/g, "ch")
        .replace(/ei/g, "ij").replace(/y/g, "ij").replace(/ou/g, "au").replace(/ie/g, "i")
        .replace(/([a-z])\1+/g, "$1").replace(/(dt|d)$/, "t");
    }).join(" ");
  }
  // Afstand tussen twee woorden. Twee letters omgedraaid ("bealsting") telt als één fout.
  function lev(a, b) {
    var m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    var d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  // Staat dit woord (of het begin ervan) in de tekst? "woord$" = precies dat woord.
  // Tikfouten: een woord van 5 letters of meer mag één letter verschillen (bijv. "homgeen", "konsument").
  // Bij ruim mag een woord van 8 letters of meer twee letters verschillen.
  // Zinsdelen van meer woorden mogen tot twee extra woorden ertussen hebben ("niet worden meegerekend").
  function lijkt(w, a) {
    if (w.indexOf(a) === 0) return true;
    var tol = a.length < 5 ? 0 : ruim() && a.length >= 8 ? 2 : 1;
    if (!tol) return false;
    for (var L = a.length - tol; L <= a.length + tol; L++) if (w.length >= L && lev(w.slice(0, L), a) <= tol) return true;
    return false;
  }
  function vind(t, alt) {
    var heel = String(alt).trim().slice(-1) === "$", a = norm(alt);
    if (!a) return false;
    var tt = " " + t + " ";
    if (heel) return tt.indexOf(" " + a + " ") >= 0;
    if (tt.indexOf(" " + a) >= 0) return true;
    // Lidwoorden en kleine woordjes in een zinsdeel mogen ontbreken ("niet in kostprijs").
    var klein = ["de", "het", "een", "van", "die", "dat"];
    var woorden = t.split(" "), delen = a.split(" ").filter(function (w, i, l) { return l.length === 1 || klein.indexOf(w) < 0; });
    if (!delen.length) return false;
    for (var i = 0; i < woorden.length; i++) {
      if (!lijkt(woorden[i], delen[0])) continue;
      var pos = i, ok = true;
      for (var k = 1; k < delen.length && ok; k++) {
        ok = false;
        for (var j = pos + 1; j <= pos + 3 && j < woorden.length; j++) if (lijkt(woorden[j], delen[k])) { pos = j; ok = true; break; }
      }
      if (ok) return true;
    }
    return false;
  }
  // Woorden die leerlingen door elkaar gebruiken. Staat één woord uit een groep bij een kernelement
  // als goed antwoord, dan tellen de andere woorden uit die groep ook. Woorden met $ tellen alleen als heel woord.
  function synoniemen() {
    return [
      ["gelijk", "hetzelfde", "zelfde", "identiek", "exact gelijk", "precies gelijk", "precies hetzelfde", "eender", "uniform", "geen verschil", "niet te onderscheiden", "inwisselbaar", "niet anders"],
      ["verschil", "anders", "ander$", "uniek", "onderscheid", "niet gelijk", "niet hetzelfde", "niet identiek", "divers", "variatie", "uiteenlop", "afwijk"],
      ["aanbieder", "producent", "bedrijf", "bedrijv", "verkoper", "onderneming", "ondernemer", "firma", "leverancier", "fabrikant"],
      ["consument", "koper", "klant", "vrager", "afnemer", "mensen", "gebruiker", "huishouden"],
      ["overheid", "staat", "regering", "gemeente", "kabinet", "rijksoverheid", "politiek"],
      ["veel", "groot aantal", "heel veel", "vele", "talrijk", "ontelbaar", "enorm aantal", "grote hoeveelheid"],
      ["hoogst", "grootst", "maxima", "meeste", "max", "hoogste", "grootste"],
      ["concurrentie", "competitie", "mededinging", "rivaliteit", "wedijver"],
      ["vermind", "verlag", "beperk", "verklein", "afnem", "minder maken", "kleiner maken", "omlaag"],
      ["belasting", "heffing", "taks", "accijns"],
      ["toezi", "controle", "controleer", "houdt in de gaten", "handhaa", "waakhond", "let op", "bewaak", "bewaakt", "check"],
      ["samenwerk", "afspra", "samen", "overleg", "onderonsje", "deal"],
      ["deel", "percentage", "procent", "gedeelte", "aandeel", "stuk van"],
      ["afzet", "omzet", "verkoop", "verkocht", "verkopen", "opbrengst"],
      ["kosten", "schade", "nadeel", "nadelen", "overlast", "vervuil", "negatie", "nadelig", "schadelijk"],
      ["voordel", "voordeel", "baat", "baten", "nut", "positie", "voordelig", "gunstig"],
      ["surplus", "welvaart", "ts$", "totaal surplus"],
      ["plaats", "plek", "locatie", "adres", "ruimte"],
      ["moeilijk", "drempel", "belemmer", "obstakel", "barriere", "lastig", "hindernis", "moeite", "hobbel", "drempels"],
      ["nieuw", "toetre", "beginn", "startend", "starter", "nieuwkomer", "intreden", "erbij komen"],
      ["bepal", "vaststel", "kiezen", "zetten", "beslissen", "beslist", "zelf", "eigen"],
      ["invloed", "beinvloed", "effect", "impact", "gevolg"],
      ["kenmerk", "eigenschap", "omstandighed", "situatie", "factor"],
      ["groep", "segment", "doelgroep", "categorie"],
      ["uitsluit", "uitgesloten", "uit te sluiten", "weren", "tegenhouden", "weghouden", "buitensluiten"],
      ["deels", "ten dele", "gedeeltelijk", "half", "een deel", "niet helemaal", "niet volledig", "voor een deel"]
    ];
  }
  function alternatieven(e) {
    var lijst = [e.tekst].concat(e.goed || []);
    var groepen = synoniemen(), extra = [];
    lijst.forEach(function (a) {
      groepen.forEach(function (g) { if (g.indexOf(a) >= 0) extra = extra.concat(g); });
    });
    return lijst.concat(extra.filter(function (x) { return lijst.indexOf(x) < 0; }));
  }
  // "niet gelijk" of "geen winst" telt niet als "gelijk" of "winst". Uitzondering: onderdelen die zelf
  // een ontkenning zijn ("geen invloed", of "ontkenning": true in de data), en goede antwoorden die met niet/geen beginnen.
  function heeftElement(tekst, e) {
    var t = norm(tekst); if (!t) return false;
    var ontkend = e.ontkenning || /(^| )(niet|geen|niemand|zonder|nooit)( |$)/.test(norm(e.tekst));
    var gestript = t.replace(/(^| )(niet|geen) [a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    var zonder = ontkend ? t : gestript;
    // "tegendeel" in de data: zinsdelen die juist het omgekeerde zeggen ("lager percentage" bij progressief).
    // Staat er zo'n zinsdeel in het antwoord, dan telt dit kernelement niet. (Het oude veld "fout" wordt niet gebruikt.)
    if ((e.tegendeel || []).some(function (a) { return vind(/^(niet|geen) /.test(norm(a)) ? t : gestript, a); })) return false;
    return alternatieven(e).some(function (a) { return vind(/^(niet|geen) /.test(norm(a)) ? t : zonder, a); });
  }
  function label(e) { var t = e.chip || e.tekst; return /^[A-Z]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
  function defMet(b, gemist) {
    var h = esc(b.definitie);
    b.elementen.slice().sort(function (x, y) { return y.tekst.length - x.tekst.length; }).forEach(function (e) {
      if (gemist.indexOf(e) >= 0) h = h.replace(esc(e.tekst), "<mark>" + esc(e.tekst) + "</mark>");
    });
    return h;
  }

  /* ---------------- opslag ---------------- */
  function sleutel() { return "remendel-begrippentrainer-v3-" + MODULE; }
  function laad() {
    try { var x = JSON.parse(localStorage.getItem(sleutel())); if (x && x.v === 3) return x; } catch (e) {}
    return { v: 3, b: {}, steek: {}, naam: "" };
  }
  function bewaar() { try { localStorage.setItem(sleutel(), JSON.stringify(st)); } catch (e) {} }
  // s: aantal dagen direct goed (0, 1 of 2 = geleerd) · goedDag: laatste dag dat s omhoog ging · dag: laatst geoefend · f: aantal keer fout
  function bs(id) { return st.b[id] || (st.b[id] = { s: 0, dag: "", f: 0 }); }

  function actief(b) { return b.elementen && b.elementen.length > 0; }
  function inEenheid(e) { return DATA.begrippen.filter(function (b) { return eenheidVan(b) === e && actief(b); }); }
  /* ---------------- module openen (aangeroepen door keuzemenu.js) ---------------- */
  window.KEUZE_TOON = function (item) { openModule(item.module, item.hoofdstuk); };
  window.KEUZE_SLUIT = function () { s = null; actie = vink = null; doos.innerHTML = ""; };

  function openModule(code, hoofdstuk) {
    MODULE = code; FILTER_H = hoofdstuk || null;
    doos.innerHTML = '<p class="bt-zacht">Begrippen laden...</p>';
    var klaar = function (data) {
      DATA = data; st = laad(); overzicht();
      // Met een nummer: haal de stand van andere computers op (stil, alleen als er iets bij komt)
      if (online() && st.nummer) haalStand(st.nummer).then(function (d) {
        if (d && voegSamen(d) && !s) overzicht();
      }, function () {});
    };
    if (cache[code]) return klaar(cache[code]);
    var opg = fetch("opgaven-" + code + ".json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    fetch("begrippen-" + code + ".json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) {
        return opg.then(function (o) {
          // Aanbevolen opgaven per begrip (opgaven-<module>.json, gemaakt met scripts/opgaven-per-begrip.py)
          if (o && o.begrippen) d.begrippen.forEach(function (b) { if (o.begrippen[b.id]) b.aanbevolen = o.begrippen[b.id].opgaven || []; });
          return d;
        });
      })
      .then(function (d) { cache[code] = d; klaar(d); })
      .catch(function () { doos.innerHTML = '<p class="bt-zacht">De begrippen konden niet worden geladen. Probeer het later nog eens.</p>'; });
  }

  /* ---------------- overzicht ---------------- */
  function overzicht() {
    s = null; actie = vink = null; sluitKnop(true);
    function rij(e, naam, titel) {
      var lijst = inEenheid(e);
      if (!lijst.length) return "";
      var p = lijst.filter(function (b) { return bs(b.id).s >= 2; }).length;
      var half = lijst.filter(function (b) { return bs(b.id).s === 1; }).length;
      var knop = '<button class="rm-cta" data-h="' + e + '">Oefenen <span class="rm-arrow" aria-hidden="true">→</span></button>';
      return '<div class="bt-hfst"><div class="bt-hfst-tekst"><div class="bt-hfst-naam">' + naam + ' <span>' + esc(titel) + '</span></div>' +
        '<div class="bt-balk dun"><b style="width:' + (p / lijst.length * 100) + '%"></b><i style="width:' + (half / lijst.length * 100) + '%"></i></div>' +
        '<div class="bt-zacht klein">' + p + " van " + lijst.length + ' <button class="bt-woord" data-uitleg="geleerd">geleerd</button>' +
        (half ? " · " + half + ' <button class="bt-woord" data-uitleg="bijna">bijna</button>' : "") +
"</div></div>" + knop + "</div>";
    }
    // Sleeptabellen (bijv. overzicht marktvormen) staan direct na hun hoofdstuk
    function tabellenNa(nr) { return (DATA.tabellen || []).filter(function (t) { return t.na_hoofdstuk === nr && !(perPar() && t.na_paragraaf); }).map(tabelRij).join(""); }
    function tabellenNaPar(nr) { return (DATA.tabellen || []).filter(function (t) { return t.na_paragraaf === nr; }).map(tabelRij).join(""); }
    var rijen = hfsten().map(function (h) {
      if (!perPar()) return rij(h.nr, "Hoofdstuk " + h.nr, h.titel) + tabellenNa(h.nr);
      return '<div class="bt-hkop">Hoofdstuk ' + h.nr + " <span>" + esc(h.titel) + "</span></div>" +
        (h.paragrafen || []).map(function (p) { return rij(p.nr, p.voorkennis ? "Voorkennis" : "§" + p.nr, p.titel) + schemaRij(schemaVan(p.nr)) + tabellenNaPar(p.nr); }).join("") + tabellenNa(h.nr);
    }).join("");
    var nogNiets = !DATA.begrippen.some(function (b) { return bs(b.id).dag; });
    var balk = online() && !st.nummer;
    var nrLink = online() ? (st.nummer ? '<button class="bt-link" id="btMeeKnop">Jouw nummer: ' + esc(st.nummer) + "</button>" :
      (nogNiets ? "" : '<button class="bt-link" id="btMeeKnop">Voortgang meenemen</button>')) :
      '<button class="bt-link" id="btMeeKnop">Voortgang meenemen</button>';
    doos.innerHTML =
      // Bovenaan: waarom oefenen met opdrachten belangrijk is, met de knop Opdrachten op één lijn met de knoppen Oefenen.
      '<div class="bt-stap1"><p class="bt-zacht">Hier met de begrippen oefenen is de eerste stap. Tijdens de toets moet je ze in een nieuwe situatie gebruiken. ' +
      "Maak vooral ook opdrachten met de begrippen " + (heeftOefenboekje() || DATA.begrippen.some(function (x) { return aanb(x).some(function (o) { return /^Oefenboekje/.test(o.ref); }); }) ? "in het oefenboekje en het boek" : "in het boek") +
      '. Klik op de knop om te zien welke opdrachten je kunt maken.</p>' +
      '<button class="rm-cta bt-licht" id="btOpgKnop">Opdrachten <span class="rm-arrow" aria-hidden="true">→</span></button></div>' +
      (balk ? '<div class="bt-ophaal"><label for="btNrIn">Al eerder geoefend? Vul je nummer in.</label>' +
        '<input class="bt-invoer bt-codeveld" id="btNrIn" placeholder="12345" inputmode="numeric" autocomplete="off" maxlength="5">' +
        '<button class="rm-cta bt-licht" id="btNrOphalen">Ophalen</button><div class="bt-melding" id="btNrInMelding"></div></div>' : "") +
      '<div class="bt-hfsten">' + rijen + "</div>" +
      '<div class="bt-links"><button class="bt-link" id="btUitlegKnop">Hoe werkt het?</button>' + nrLink + "</div>" +
      '<div class="bt-uitleg" id="btUitleg" hidden>' +
      "<p><b>Zo werkt het.</b> Je ziet een begrip en zegt de definitie in je hoofd of hardop. Daarna vink je aan welke onderdelen je wist. Soms typ je de definitie.</p>" +
      "<p><b>Iets gemist?</b> Dan schrijf je de definitie over uit je hoofd. Het begrip komt later nog een keer terug.</p>" +
      "<p><b>Geleerd.</b> Heb je een begrip op twee verschillende dagen direct goed, dan heb je het geleerd. Daarna oefen je het in de opgaven.</p>" +
      "<p><b>Opdrachten.</b> Met de knop Opdrachten zie je per begrip een paar opgaven waarin je het begrip toepast. Het is geen overzicht van alle stof: maak ook de andere opgaven die je docent opgeeft.</p>" +
      (perPar() && DATA.hoofdstukken.some(function (h) { return (h.paragrafen || []).some(function (p) { return p.voorkennis; }); }) ?
        "<p><b>Voorkennis.</b> Deze begrippen ken je al uit klas 2 of 3. Weet je ze nog goed? Dan kun je dit blok overslaan.</p>" : "") +
      (perPar() && (DATA.schemas || []).length ? "<p><b>Extra opdrachten.</b> Na sommige paragrafen staat een extra opdracht, zoals een schema of een berekening. Zo zie je hoe de begrippen samenhangen.</p>" : "") +
      (DATA.begrippen.some(function (b) { return b.nietInBoek; }) ? "<p><b>Niet in je boek.</b> Sommige begrippen staan niet in je boek. Je moet ze wel kennen voor de SE's en het examen.</p>" : "") +
      (online() ? "<p><b>Andere computer?</b> Na je eerste oefenronde krijg je een nummer. Vul dat in op een andere computer, dan gaat je voortgang mee.</p>" :
        "<p><b>Andere computer?</b> Klik op Voortgang meenemen. Je krijgt een code die je op een andere computer invult.</p>") +
      '<p class="bt-klein">Sneltoetsen: spatie, 1 t/m 4 en Enter. <button class="bt-link" id="btWisKnop">Voortgang wissen</button></p></div>';
    doos.querySelectorAll("[data-h]").forEach(function (k) { k.onclick = function () { startSessie(perPar() ? k.dataset.h : +k.dataset.h); }; });
    doos.querySelectorAll("[data-schema]").forEach(function (k) { k.onclick = function () { s = null; toonSchema(schemaVan(k.dataset.schema), null); }; });
    doos.querySelectorAll("[data-tabel]").forEach(function (k) {
      k.onclick = function () { tabelOefening(DATA.tabellen.filter(function (t) { return t.id === k.dataset.tabel; })[0]); };
    });
    doos.querySelectorAll("[data-uitleg]").forEach(function (k) { k.onclick = function (e) { e.stopPropagation(); woordUitleg(k); }; });
    document.getElementById("btUitlegKnop").onclick = function () { var u = document.getElementById("btUitleg"); u.hidden = !u.hidden; };
    document.getElementById("btOpgKnop").onclick = opgavenDialoog;
    var mee = document.getElementById("btMeeKnop"); if (mee) mee.onclick = meenemenDialoog;
    if (balk) {
      var veld = document.getElementById("btNrIn"), m = document.getElementById("btNrInMelding");
      var gaan = function () { ophalen(veld.value, m); };
      document.getElementById("btNrOphalen").onclick = gaan;
      veld.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); gaan(); } });
    }
    document.getElementById("btWisKnop").onclick = function () {
      dialoog("<h3>Voortgang wissen?</h3><p>Al je voortgang voor " + esc(moduleNr()) + " wordt gewist. Dit kun je niet terugdraaien.</p>",
        [["Annuleren", "bt-licht", null], ["Wissen", "bt-terra", function () {
          if (FILTER_H) {   // alleen dit hoofdstuk wissen, de andere hoofdstukken in hetzelfde bestand blijven staan
            DATA.begrippen.forEach(function (b) { if (b.hoofdstuk === FILTER_H) delete st.b[b.id]; });
            (DATA.schemas || []).forEach(function (sc) { if (sc.hoofdstuk === FILTER_H) { if (st.schema) delete st.schema[sc.id]; if (st.schemaStand) delete st.schemaStand[sc.id]; } });
            (DATA.tabellen || []).forEach(function (t) { if (t.na_hoofdstuk === FILTER_H) { if (st.tabel) delete st.tabel[t.id]; if (st.tabelStand) delete st.tabelStand[t.id]; } });
          } else { var naam = st.naam; st = { v: 3, b: {}, steek: {}, naam: naam, nummer: st.nummer }; }
          bewaar(); stuurStand(); overzicht();
        }]]);
    };
  }

  /* ---------------- sleeptabel (bijv. overzicht marktvormen) ---------------- */
  // Leerling sleept kenmerken naar de juiste cel. Klikken werkt ook: klik op een kenmerk en dan op een vakje.
  // Gelijke teksten (bijv. "Homogeen") zijn uitwisselbaar: een kenmerk is goed als de tekst in die cel hoort.
  function tabelRij(t) {
    var gedaan = st.tabel && st.tabel[t.id];
    var bezig = Object.keys((st.tabelStand || {})[t.id] || {}).length, totaal = t.rijen.length * (t.kolommen.length - (t.gegeven || []).length);
    var tekst = bezig ? "Je bent al begonnen: " + bezig + " van de " + totaal + " vakjes ingevuld." :
      gedaan ? "Helemaal goed gedaan. Oefen hem gerust nog een keer." : (t.kort || "Sleep de kenmerken naar de juiste marktvorm.");
    return '<div class="bt-hfst bt-tabelrij"><div class="bt-hfst-tekst"><div class="bt-hfst-naam">' + esc(t.titel) + "</div>" +
      '<div class="bt-zacht klein">' + tekst + "</div></div>" +
      '<button class="rm-cta' + (gedaan && !bezig ? " bt-licht" : "") + '" data-tabel="' + esc(t.id) + '">' + (bezig ? "Verder" : "Oefenen") +
      ' <span class="rm-arrow" aria-hidden="true">→</span></button></div>';
  }
  // Schema's (invulopdrachten en berekeningen) krijgen net als een sleeptabel een eigen rij na hun paragraaf.
  function schemaRij(sc) {
    if (!sc) return "";
    var gedaan = st.schema && st.schema[sc.id], stand = st.schemaStand && st.schemaStand[sc.id];
    var bezig = stand && ((stand.goed || []).length || Object.keys(stand.vakken || {}).length), totaal = Object.keys(sc.vakken).length;
    var tekst = bezig ? "Je bent al begonnen: " + (stand.goed || []).length + " van de " + totaal + " vakken goed." :
      gedaan ? "Helemaal goed gedaan. Oefen hem gerust nog een keer." : (sc.kort || sc.opdracht);
    return '<div class="bt-hfst bt-tabelrij"><div class="bt-hfst-tekst"><div class="bt-hfst-naam">' + esc(sc.titel) + "</div>" +
      '<div class="bt-zacht klein">' + esc(tekst) + "</div></div>" +
      '<button class="rm-cta' + (gedaan && !bezig ? " bt-licht" : "") + '" data-schema="' + esc(sc.paragraaf) + '">' + (bezig ? "Verder" : "Oefenen") +
      ' <span class="rm-arrow" aria-hidden="true">→</span></button></div>';
  }
  function tabelOefening(t) {
    s = null; actie = vink = null; sluitKnop(false);
    // Kolommen in t.gegeven (bijv. een voorbeeld) staan er al: daar komen geen kaartjes voor.
    var gegeven = t.gegeven || [], kaartjes = [], nr = 0;
    t.rijen.forEach(function (r) { r.cellen.forEach(function (c, ci) { if (gegeven.indexOf(ci) < 0) kaartjes.push({ id: nr, tekst: c }); nr++; }); });
    kaartjes = schud(kaartjes);
    // Eerder (deels) ingevulde tabel? Die komt terug. Per vakje "r-c": [kaartje-id, tekst]
    st.tabelStand = st.tabelStand || {};
    var stand = st.tabelStand[t.id] || {};
    var bewaarStand = function () {
      var x = {};
      doos.querySelectorAll(".bt-cel").forEach(function (c) {
        var k = c.querySelector(".bt-kaartje"); if (k) x[c.dataset.r + "-" + c.dataset.c] = [+k.dataset.id, k.textContent];
      });
      st.tabelStand[t.id] = x; bewaar(); tabelVuil = true;
    };
    var gekozen = null;
    var cel = function (ri, ci) {
      if (gegeven.indexOf(ci) >= 0) return '<div class="bt-gcel">' + esc(t.rijen[ri].cellen[ci]) + "</div>";
      return '<div class="bt-cel" data-r="' + ri + '" data-c="' + ci + '"></div>';
    };
    doos.innerHTML = '<div class="bt-sleep">' +
      '<div class="bt-sessiebalk"><button class="bt-link" id="btTabelTerug">Stoppen</button><span class="bt-zacht klein"><span id="btTabelTeller"></span>' +
      (Object.keys(stand).length ? ' · <button class="bt-link" id="btTabelOpnieuw">Opnieuw beginnen</button>' : "") + "</span></div>" +
      '<h3 class="bt-sleep-titel">' + esc(t.titel) + "</h3>" +
      '<p class="bt-zacht">' + esc(t.uitleg) + "</p>" +
      '<div class="bt-tabelwrap"><div class="bt-tabel" style="grid-template-columns: 11em repeat(' + t.kolommen.length + ', minmax(7.5em, 1fr))">' +
      '<div class="bt-th">' + esc(t.rijkop || "Marktvorm") + '</div>' + t.kolommen.map(function (k) { return '<div class="bt-th">' + esc(k) + "</div>"; }).join("") +
      t.rijen.map(function (r, ri) { return '<div class="bt-rkop">' + esc(r.kop) + "</div>" + r.cellen.map(function (c, ci) { return cel(ri, ci); }).join(""); }).join("") +
      "</div></div>" +
      '<div class="bt-bak" id="btBak"></div>' +
      '<div class="bt-melding" id="btTabelMelding"></div>' +
      '<button class="rm-cta bt-breed" id="btTabelCheck">Controleer</button></div>';
    var bak = document.getElementById("btBak");
    var maak = function (k) {
      var el = document.createElement("button");
      el.className = "bt-kaartje"; el.textContent = k.tekst; el.draggable = true; el.dataset.id = k.id;
      el.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", k.id); el.classList.add("sleept"); });
      el.addEventListener("dragend", function () { el.classList.remove("sleept"); });
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        if (el.parentNode !== bak) { terug(el); return; }            // geplaatst kaartje: terug naar de bak
        if (gekozen === el) { el.classList.remove("gekozen"); gekozen = null; return; }
        if (gekozen) gekozen.classList.remove("gekozen");
        gekozen = el; el.classList.add("gekozen");
      });
      return el;
    };
    var terug = function (el) {
      var c = el.parentNode; el.classList.remove("fout", "goed", "gekozen"); bak.appendChild(el);
      if (c && c.classList) c.classList.remove("fout", "goed"); tel(); bewaarStand();
    };
    var zet = function (el, c) {
      var oud = c.querySelector(".bt-kaartje"); if (oud && oud !== el) terug(oud);
      var van = el.parentNode; if (van && van.classList && van.classList.contains("bt-cel")) van.classList.remove("fout", "goed");
      el.classList.remove("gekozen", "fout", "goed"); c.classList.remove("fout", "goed"); c.appendChild(el); gekozen = null;
      document.getElementById("btTabelMelding").textContent = ""; tel(); bewaarStand();
    };
    var tel = function () {
      var n = doos.querySelectorAll(".bt-cel .bt-kaartje").length, tot = doos.querySelectorAll(".bt-cel").length;
      document.getElementById("btTabelTeller").textContent = n + " / " + tot + " geplaatst";
    };
    kaartjes.forEach(function (k) { bak.appendChild(maak(k)); });
    Object.keys(stand).forEach(function (key) {
      var rc = key.split("-"), c = doos.querySelector('.bt-cel[data-r="' + rc[0] + '"][data-c="' + rc[1] + '"]');
      var k = bak.querySelector('.bt-kaartje[data-id="' + stand[key][0] + '"]');
      if (c && k && k.textContent === stand[key][1]) c.appendChild(k);     // alleen als de tabel niet is veranderd
    });
    doos.querySelectorAll(".bt-cel").forEach(function (c) {
      c.addEventListener("dragover", function (e) { e.preventDefault(); c.classList.add("over"); });
      c.addEventListener("dragleave", function () { c.classList.remove("over"); });
      c.addEventListener("drop", function (e) {
        e.preventDefault(); c.classList.remove("over");
        var el = doos.querySelector('.bt-kaartje[data-id="' + e.dataTransfer.getData("text/plain") + '"]'); if (el) zet(el, c);
      });
      c.addEventListener("click", function () { if (gekozen) zet(gekozen, c); });
    });
    bak.addEventListener("dragover", function (e) { e.preventDefault(); });
    bak.addEventListener("drop", function (e) {
      e.preventDefault(); var el = doos.querySelector('.bt-kaartje[data-id="' + e.dataTransfer.getData("text/plain") + '"]'); if (el) terug(el);
    });
    tel();
    document.getElementById("btTabelTerug").onclick = function () { stuurStand(); overzicht(); };
    var opnieuw = document.getElementById("btTabelOpnieuw");
    if (opnieuw) opnieuw.onclick = function () { delete st.tabelStand[t.id]; bewaar(); tabelOefening(t); };
    document.getElementById("btTabelCheck").onclick = function () {
      var cellen = doos.querySelectorAll(".bt-cel"), goed = 0, leeg = 0, fout = 0;
      cellen.forEach(function (c) {
        var k = c.querySelector(".bt-kaartje"); c.classList.remove("fout", "goed");
        if (!k) { leeg++; return; }
        var ok = k.textContent === t.rijen[+c.dataset.r].cellen[+c.dataset.c];
        c.classList.add(ok ? "goed" : "fout"); k.classList.toggle("fout", !ok); if (ok) goed++; else fout++;
      });
      var m = document.getElementById("btTabelMelding");
      if (goed === cellen.length) {
        st.tabel = st.tabel || {}; st.tabel[t.id] = true; delete st.tabelStand[t.id]; bewaar(); stuurStand();
        m.textContent = "";
        var knop = document.getElementById("btTabelCheck");
        knop.textContent = "Helemaal goed! Terug naar het overzicht"; knop.onclick = overzicht;
        doos.querySelectorAll(".bt-kaartje").forEach(function (k) { k.draggable = false; k.disabled = true; });
        bak.style.display = "none";
        return;
      }
      m.textContent = goed + " van de " + cellen.length + " goed." +
        (fout ? " De rode vakjes kloppen nog niet: klik erop om het kenmerk terug te zetten." : "") +
        (leeg ? " Er " + (leeg === 1 ? "is nog 1 vakje" : "zijn nog " + leeg + " vakjes") + " leeg." : "");
    };
    doos.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Klein uitlegwolkje onder "geleerd" of "bijna"
  var WOORDEN = {
    geleerd: "Een begrip is geleerd als je het op twee verschillende dagen direct goed had.",
    bijna: "Een begrip is bijna geleerd als je het één dag direct goed had. Heb je het op een andere dag weer direct goed, dan is het geleerd."
  };
  function woordUitleg(k) {
    var oud = document.querySelector(".bt-wolk"), zelfde = oud && oud.dataset.voor === k.dataset.uitleg + k.closest(".bt-hfst").querySelector("[data-h]").dataset.h;
    if (oud) oud.remove();
    if (zelfde) return;
    var w = document.createElement("div");
    w.className = "bt-wolk"; w.textContent = WOORDEN[k.dataset.uitleg];
    w.dataset.voor = k.dataset.uitleg + k.closest(".bt-hfst").querySelector("[data-h]").dataset.h;
    k.closest(".bt-hfst-tekst").appendChild(w);
  }
  document.addEventListener("click", function (e) { var w = document.querySelector(".bt-wolk"); if (w && !e.target.closest(".bt-woord")) w.remove(); });


  function heeftOefenboekje() { return DATA.begrippen.some(function (b) { return b.opgaven && b.opgaven.oefenboekje && b.opgaven.oefenboekje.length; }); }
  // Welke opgaven horen bij de begrippen die je nog niet hebt geleerd?
  function opgavenDialoog() {
    if (!window.jspdf) return dialoog("<h3>Opdrachten bij de begrippen</h3><p>De pdf kan nu niet worden gemaakt. Probeer het later opnieuw.</p>", [["Sluiten", "", null]]);
    opgavenPdf();
  }
  // Pdf: per hoofdstuk of paragraaf alle begrippen, met bij elk begrip 2 à 3 opgaven om het toe te passen
  function opgavenPdf() {
    var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    var L = 20, B = 170, y = 24;
    function ruimte(h) { if (y + h > 282) { doc.addPage(); y = 22; } }
    doc.setFont("helvetica", "bold"); doc.setFontSize(17); doc.text("Opdrachten bij de begrippen", L, y); y += 7;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(70);
    doc.text("Economie " + (DATA.klas || "4 havo") + " · " + moduleNr() + ": " + titelNu(), L, y); y += 9;
    doc.setTextColor(0); doc.setFontSize(10.5);
    var intro = doc.splitTextToSize("Met deze opgaven oefen je de begrippen: je past ze toe in een nieuwe situatie. Begin bij de begrippen die je nog niet hebt geleerd.", B);
    doc.text(intro, L, y); y += intro.length * 5 + 1.5;
    doc.setFont("helvetica", "bold");
    var letop = doc.splitTextToSize("Let op: dit is geen overzicht van alle stof. Maak ook de andere opgaven die je docent opgeeft.", B);
    doc.text(letop, L, y); y += letop.length * 5 + 4; doc.setFont("helvetica", "normal");
    var groepen = [];
    hfsten().forEach(function (h) {
      if (perPar()) (h.paragrafen || []).forEach(function (p) { groepen.push({ nr: p.nr, titel: parKop(p) }); });
      else groepen.push({ nr: h.nr, titel: "Hoofdstuk " + h.nr + ": " + h.titel });
    });
    groepen.forEach(function (g) {
      var lijst = DATA.begrippen.filter(function (b) { return actief(b) && eenheidVan(b) === g.nr; });
      if (!lijst.length) return;
      ruimte(18);
      doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(g.titel, L, y); y += 2;
      doc.setLineWidth(0.2); doc.line(L, y, L + B, y); y += 6;
      lijst.forEach(function (b) {
        var opg = aanb(b), geleerd = bs(b.id).s >= 2;
        // "Boek blz. 14, opgave 5a   ·   Oefenboekje blz. 11, opgave 9g"; een verwijzing blijft altijd op één regel
        doc.setFont("helvetica", "normal"); doc.setFontSize(10);
        // Zonder oefenboekje (4 mavo) is alles uit het boek: dan geen "Boek" ervoor
        var bron = heeftOefenboekje() || DATA.begrippen.some(function (x) { return aanb(x).some(function (o) { return /^Oefenboekje/.test(o.ref); }); });
        var items = opg.map(function (a) {
          var nr = a.ref.replace(/^Oefenboekje /, "").replace(/^.* opg\. /, "");
          var waar = bron ? (/^Oefenboekje/.test(a.ref) ? "Oefenboekje " : "Boek ") : "";
          return waar + (waar ? "opgave " : "Opgave ") + nr + (a.blz ? ", blz. " + a.blz : "");
        });
        var r = [];
        if (!items.length) r = ["Er is voor dit begrip geen oefenopdracht."];
        items.forEach(function (it) {
          var regel = r.length ? r[r.length - 1] + "   ·   " + it : it;
          if (r.length && doc.getTextWidth(regel) <= B) r[r.length - 1] = regel; else r.push(it);
        });
        ruimte(5.5 + r.length * 4.4 + 3);
        doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(0); doc.text(b.begrip, L, y);
        if (geleerd) { var w = doc.getTextWidth(b.begrip); doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(110); doc.text("geleerd", L + w + 3, y); }
        y += 5;
        doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(opg.length ? 40 : 110);
        doc.text(r, L, y); y += r.length * 4.4 + 3.5;
      });
      y += 2;
    });
    doc.save("opgaven-" + MODULE.toLowerCase() + ".pdf");
  }

  /* ---------------- sessie ---------------- */
  function startSessie(h) {
    var lijst = schud(inEenheid(h).map(function (b) { return b.id; }));
    if (!lijst.length) return overzicht();
    // Typvraag: altijd als het begrip vandaag geleerd kan worden (al één dag goed), anders ongeveer 1 op de 5.
    var typen = {}, nu = vandaag();
    lijst.forEach(function (id) {
      var x = bs(id);
      if ((x.s === 1 && x.goedDag !== nu) || Math.random() < TYPKANS) typen[id] = true;
    });
    if (lijst.length >= 3 && !Object.keys(typen).length) typen[lijst[1 + Math.floor(Math.random() * (lijst.length - 1))]] = true;
    s = { h: h, totaal: lijst.length, rij: lijst, typen: typen, klaar: [], direct: [], fout: [], nieuwParaat: [], terug: {}, mee: [] };
    volgende();
    doos.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Een kop alleen als de kaart anders is dan normaal.
  function kaartKop(b, soort) {
    var t = soort === "typ" ? "Typvraag" : soort === "os" ? "Overschrijven" : soort === "terug" ? "Nog een keer" : "";
    return t ? '<div class="bt-kaartkop"><span class="bt-typ">' + t + "</span></div>" : "";
  }
  function balk() {
    // herhalingen die nog komen tellen zichtbaar mee, zodat de balk niet lijkt stil te staan
    var nogTerug = s.rij.filter(function (id) { return s.fout.indexOf(id) >= 0; }).length;
    return '<div class="bt-sessiebalk"><button class="bt-link" id="btStop">Stoppen</button><div class="bt-balk"><b style="width:' +
      Math.round(s.klaar.length / s.totaal * 100) + '%"></b></div><span class="bt-zacht">' + s.klaar.length + " / " + s.totaal +
      (nogTerug ? " · nog " + nogTerug + " keer terug" : "") + "</span></div>";
  }
  // Tijdens een sessie verdwijnt de knop Sluiten van de weergave, zodat het niet lijkt alsof je de oefening kunt wegklikken.
  function sluitKnop(zichtbaar) { var k = document.getElementById("oefViewerSluit"); if (k) k.hidden = !zichtbaar; }
  function toon(html, klasse) {
    sluitKnop(false);
    doos.innerHTML = balk() + '<div class="bt-kaart ' + (klasse || "") + '">' + html + "</div>";
    document.getElementById("btStop").onclick = einde;
  }
  function knop(tekst, id, extra) { return '<button class="rm-cta bt-breed ' + (extra || "") + '" id="' + id + '">' + tekst + "</button>"; }

  function volgende() {
    if (!s.rij.length) return einde();
    var b = DATA.begrippen.filter(function (x) { return x.id === s.rij[0]; })[0];
    var typ = s.typen[b.id] && s.fout.indexOf(b.id) < 0;
    if (typ) {
      var x0 = bs(b.id), kanParaat = x0.s === 1 && x0.goedDag !== vandaag();
      toon(kaartKop(b, "typ") + '<div class="bt-begrip">' + esc(b.begrip) + '</div>' + nib(b) + '<p class="bt-zacht">' +
        (kanParaat ? "Typ de definitie. Heb je hem goed, dan heb je dit begrip geleerd." : "Typ de definitie in je eigen woorden.") + "</p>" +
        '<textarea class="bt-invoer" id="btTyp" spellcheck="false" autocomplete="off"></textarea>' + knop("Controleer", "btVerder"));
      var t = document.getElementById("btTyp");
      geenPlakken(t); t.focus();
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); document.getElementById("btVerder").click(); } });
      document.getElementById("btVerder").onclick = function () { if (!t.value.trim()) return t.focus(); check(b, t.value.trim()); };
      actie = null; vink = null;
    } else {
      toon(kaartKop(b, s.fout.indexOf(b.id) >= 0 ? "terug" : null) + '<div class="bt-begrip">' + esc(b.begrip) + '</div>' + nib(b) + '<p class="bt-zacht">Zeg de definitie in je hoofd of hardop.</p>' + knop("Toon definitie", "btVerder"));
      document.getElementById("btVerder").onclick = function () { check(b, null); };
      actie = function () { check(b, null); }; vink = null;
    }
  }

  // Label bij begrippen die niet als begrip in het boek staan (groen in de begrippenlijst)
  function nib(b) { return b.nietInBoek ? '<div class="bt-nib">' + esc(DATA.nietInBoekTekst || "Staat niet als begrip in je boek: wel kennen voor SE en examen") + "</div>" : ""; }
  function weetje(b) {
    var t = b.weetje || b.kenmerken;
    var meld = MELD_FORMULIER.url ? '<button class="bt-link bt-meld" data-meld="' + esc(b.id) + '">Klopt er iets niet?</button>' : "";
    if (!t && !meld) return "";
    return '<div class="bt-onder">' + (t ? '<details class="bt-weet"><summary>Goed om te weten</summary><p>' + esc(t) + "</p></details>" : "<span></span>") + meld + "</div>";
  }

  function check(b, getypt) {
    var auto = getypt !== null;
    var aan = b.elementen.map(function (e) { return auto ? heeftElement(getypt, e) : false; });
    toon(kaartKop(b, auto ? "typ" : null) + '<div class="bt-begrip klein">' + esc(b.begrip) + "</div>" + nib(b) +
      (auto ? '<div class="bt-jij"><span>Jij typte</span>' + esc(getypt) + "</div>" : "") +
      '<div class="bt-def">' + esc(b.definitie) + "</div>" + weetje(b) +
      '<p class="bt-vraag">' + (auto ? "Dit stond in jouw antwoord:" : "Vink aan welke onderdelen je wist.") + "</p>" +
      '<div class="bt-lijst">' + b.elementen.map(function (e, i) {
        return '<button class="bt-el' + (aan[i] ? " aan" : "") + (auto && !aan[i] ? " mist" : "") + '" data-i="' + i + '"' + (auto ? " disabled" : "") + '><span class="bt-vk"></span><span>' +
          esc(label(e)) + "</span>" + (auto && !aan[i] ? '<span class="bt-nr">mist</span>' : "") + "</button>";
      }).join("") + "</div>" +
      knop("Verder", "btVerder"));
    if (!auto) doos.querySelectorAll(".bt-el").forEach(function (el) {
      el.onclick = function () { var i = +el.dataset.i; aan[i] = !aan[i]; el.classList.toggle("aan", aan[i]); };
    });
    var verder = function () {
      var gemist = b.elementen.filter(function (e, i) { return !aan[i]; });
      if (gemist.length) overschrijven(b, gemist); else goed(b);
    };
    document.getElementById("btVerder").onclick = verder;
    actie = verder;
    koppelMeld(b, getypt);
    vink = auto ? null : function (i) { var el = doos.querySelector('.bt-el[data-i="' + i + '"]'); if (el) el.click(); };
  }

  function goed(b) {
    var x = bs(b.id), nu = vandaag();
    var eerste = s.fout.indexOf(b.id) < 0;
    var wasParaat = x.s >= 2;
    if (eerste) {
      if (x.goedDag !== nu) { x.s = Math.min(2, x.s + 1); x.goedDag = nu; }
      s.direct.push(b.id);
      if (x.s >= 2 && !wasParaat) s.nieuwParaat.push(b.id);
    }
    x.dag = nu; bewaar();
    s.rij.shift(); s.klaar.push(b.id);
    var nieuw = x.s >= 2 && !wasParaat;
    var kop = !eerste ? "Nu zit het erin" : nieuw ? "Geleerd!" : "Goed";
    var sub = !eerste ? "Een volgende keer komt het terug." : wasParaat ? "Je kent het nog. Mooi." :
      nieuw ? "Kun je het ook gebruiken? Probeer " + eersteOpgave(b) + "." : "Nog één keer goed op een andere dag en je hebt het geleerd.";
    toon(kaartKop(b) + '<div class="bt-begrip">' + esc(b.begrip) + '</div><div class="bt-goed"><i></i>' + kop + '</div><p class="bt-zacht">' + sub + "</p>" + knop("Volgende", "btVerder"));
    document.getElementById("btVerder").onclick = volgende;
    actie = volgende; vink = null;
  }

  function overschrijven(b, gemist) {
    var x = bs(b.id), nu = vandaag();
    if (s.fout.indexOf(b.id) < 0) {
      s.fout.push(b.id); x.f++;
      if (x.s >= 2) x.s = 1;          // geleerd begrip dat fout gaat: weer een stap terug
      x.dag = nu; bewaar();
    }
    toon(kaartKop(b, "os") + '<div class="bt-begrip klein">' + esc(b.begrip) + "</div>" +
      '<p class="bt-zacht">Lees de definitie goed. Als je gaat typen, verdwijnt hij.</p>' +
      '<div class="bt-def" id="btVoorbeeld">' + defMet(b, gemist) + "</div>" +
      '<div class="bt-verborgen" id="btWeg" hidden>Verborgen. <button class="bt-link" id="btKijk">Nog een keer kijken</button></div>' +
      '<textarea class="bt-invoer" id="btOs" spellcheck="false" autocomplete="off" placeholder="Typ de definitie uit je hoofd"></textarea>' +
      '<div class="bt-melding" id="btMelding"></div>' + knop("Controleer", "btVerder", "bt-terra"), "os");
    var t = document.getElementById("btOs");
    geenPlakken(t); t.focus();
    t.addEventListener("input", function () { if (t.value) { document.getElementById("btVoorbeeld").hidden = true; document.getElementById("btWeg").hidden = false; } });
    t.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); document.getElementById("btVerder").click(); } });
    document.getElementById("btKijk").onclick = function () { t.value = ""; document.getElementById("btVoorbeeld").hidden = false; document.getElementById("btWeg").hidden = true; t.focus(); };
    document.getElementById("btVerder").onclick = function () {
      if (!t.value.trim()) return t.focus();
      var mist = b.elementen.filter(function (e) { return !heeftElement(t.value, e); });
      if (mist.length) {
        document.getElementById("btMelding").innerHTML = "Je mist nog: " + mist.map(function (e) { return "<b>" + esc(label(e)) + "</b>"; }).join(", ") + ". Kijk nog een keer.";
        t.value = ""; var v = document.getElementById("btVoorbeeld"); v.innerHTML = defMet(b, mist); v.hidden = false; document.getElementById("btWeg").hidden = true; t.focus();
        return;
      }
      s.rij.shift();
      s.terug[b.id] = (s.terug[b.id] || 0) + 1;
      var nogEens = s.terug[b.id] <= MAX_TERUG;
      if (nogEens) s.rij.splice(Math.min(TERUG_NA, s.rij.length), 0, b.id);
      else { s.klaar.push(b.id); s.mee.push(b.id); }
      toon('<div class="bt-begrip">' + esc(b.begrip) + '</div><div class="bt-goed"><i></i>Goed overgeschreven</div><p class="bt-zacht">' +
        (nogEens ? "Straks komt het nog een keer langs." : "Lastig begrip. Je ziet het straks terug bij Nog even oefenen.") + "</p>" + knop("Volgende", "btVerder"));
      document.getElementById("btVerder").onclick = volgende; actie = volgende;
    };
    actie = null; vink = null;
  }

  function geenPlakken(el) { ["paste", "drop"].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); }); }); }

  // "H5 §1 opg. 3" wordt "opgave 3 van §5.1" (Pincode) of "H5 §1 opgave 3" (PE).
  function ref(r) {
    var v = r.match(/^H(\d+) weet je het nog opg\. (\S+)$/);
    if (v) return "opgave " + v[2] + " van Weet je het nog? (hoofdstuk " + v[1] + ")";
    var m = r.match(/^H(\d+) §(\d+) opg\. (\d+)$/);
    if (m && perPar()) return "opgave " + m[3] + " van §" + m[1] + "." + m[2];
    return r.replace("opg.", "opgave");
  }
  // Aanbevolen opgave als korte verwijzing: "Oefenboekje 9g", "Boek H1 §2 opg. 3b" of bij paragrafen "Boek §5.1 opg. 3b"
  function kort(ref) { return perPar() ? ref.replace(/^Boek H(\d+) §(\d+) /, "Boek §$1.$2 ") : ref; }
  // ... en als stukje zin: "opgave 9g uit het oefenboekje", "opgave 3b van §5.1 in het boek"
  function zin(ref) {
    var m;
    if ((m = ref.match(/^Oefenboekje (.+)$/))) return "opgave " + m[1] + " uit het oefenboekje";
    if ((m = ref.match(/^Boek H(\d+) §(\d+) opg\. (.+)$/))) return "opgave " + m[3] + " van " + (perPar() ? "§" + m[1] + "." + m[2] : "H" + m[1] + " §" + m[2]) + " in het boek";
    if ((m = ref.match(/^Boek H(\d+) Weet je het nog\? opg\. (.+)$/))) return "opgave " + m[2] + " van Weet je het nog? (hoofdstuk " + m[1] + ") in het boek";
    if ((m = ref.match(/^Boek (H\d+ )?(.+?) opg\. (.+)$/))) return "opgave " + m[3] + " van de " + m[2] + (m[1] ? " van " + m[1].trim() : "") + " in het boek";
    return ref;
  }
  function aanb(b) { return b.aanbevolen || []; }
  // Eén opgave om het begrip toe te passen: liefst uit het oefenboekje, anders uit het boek.
  function eersteOpgave(b) {
    if (aanb(b).length) return zin(aanb(b)[0].ref);
    var o = b.opgaven || {};
    if (o.oefenboekje && o.oefenboekje.length) return "opgave " + o.oefenboekje[0] + " uit het oefenboekje";
    if (o.boek && o.boek.length) return ref(o.boek[0]) + " uit het boek";
    return "een opgave uit " + eenheidNaam(eenheidVan(b));
  }
  // Twee opgaven uit het oefenboekje die bij deze begrippen horen (die het vaakst voorkomen), anders uit het boek.
  function sessieOpgaven(lijst) {
    // Met aanbevolen opgaven: de twee die bij de meeste van deze begrippen horen
    if (lijst.some(function (b) { return aanb(b).length; })) {
      var tel = {}, wie = {};
      lijst.forEach(function (b) { aanb(b).forEach(function (a, i) { tel[a.ref] = (tel[a.ref] || 0) + 3 - i; }); });
      var top2 = Object.keys(tel).sort(function (a, c) { return tel[c] - tel[a]; }).slice(0, 2);
      var z = top2.map(zin), m1 = z[0].match(/^opgave (\S+) (.+)$/), m2 = z[1] && z[1].match(/^opgave (\S+) (.+)$/);
      if (m1 && m2 && m1[2] === m2[2]) return "opgave " + m1[1] + " en " + m2[1] + " " + m1[2];   // zelfde plek: "opgave 9g en 11f uit het oefenboekje"
      return z.join(" en ");
    }
    function top(veld) {
      var tel = {};
      lijst.forEach(function (b) { ((b.opgaven || {})[veld] || []).forEach(function (n) { tel[n] = (tel[n] || 0) + 1; }); });
      return Object.keys(tel).sort(function (a, c) { return tel[c] - tel[a]; }).slice(0, 2);
    }
    var ob = top("oefenboekje");
    if (ob.length) { ob.sort(function (a, c) { return a - c; }); return (ob.length > 1 ? "opgave " + ob[0] + " en " + ob[1] : "opgave " + ob[0]) + " uit het oefenboekje"; }
    var bk = top("boek");
    // twee opgaven uit dezelfde paragraaf: "opgave 4 en 5 van §5.3"
    var m1 = bk[0] && bk[0].match(/^(H\d+ §\d+) opg\. (\d+)$/), m2 = bk[1] && bk[1].match(/^(H\d+ §\d+) opg\. (\d+)$/);
    if (perPar() && m1 && m2 && m1[1] === m2[1]) {
      var nrs = [+m1[2], +m2[2]].sort(function (a, c) { return a - c; });
      return "opgave " + nrs[0] + " en " + nrs[1] + ref(bk[0]).replace(/^opgave \d+/, "") + " uit het boek";
    }
    return bk.length ? bk.map(ref).join(" en ") + " uit het boek" : "";
  }

  /* ---------------- einde ---------------- */
  // "Oefenboekje 9, 11 · Boek H1 §1 opg. 2 en 5" (of een verwijzing naar het hoofdstuk als er niets gekoppeld is)
  function opgaven(b) {
    if (aanb(b).length) return aanb(b).map(function (a) { return kort(a.ref); }).join(" · ");
    var o = b.opgaven || {}, delen = [];
    if (o.oefenboekje && o.oefenboekje.length) delen.push("Oefenboekje " + o.oefenboekje.join(", "));
    if (o.boek && o.boek.length) {
      var groep = {}, volgorde = [];
      o.boek.forEach(function (r) {
        var m = r.match(/^(H\d+ §\d+) opg\. (\d+)$/); if (!m) return;
        if (perPar()) m[1] = m[1].replace(/^H(\d+) §(\d+)$/, "§$1.$2");
        if (!groep[m[1]]) { groep[m[1]] = []; volgorde.push(m[1]); }
        groep[m[1]].push(m[2]);
      });
      delen.push("Boek " + volgorde.map(function (k) { var l = groep[k]; return k + " opg. " + (l.length > 1 ? l.slice(0, -1).join(", ") + " en " + l[l.length - 1] : l[0]); }).join("; "));
    }
    return delen.length ? delen.join(" · ") : "Opgaven " + eenheidNaam(eenheidVan(b)) + " in het boek";
  }
  function einde() {
    if (!s) return overzicht();
    // Hele paragraaf geoefend en is er een schema? Dan eerst het schema, daarna het eindscherm.
    var nieuwNr = online() && !st.nummer;
    if (online() && st.nummer) stuurStand();
    var h = s.h, lijst = inEenheid(h);
    var p = lijst.filter(function (b) { return bs(b.id).s >= 2; }).length;
    var afgemaakt = s.klaar.length === s.totaal;
    var fout = s.fout.map(function (id) { return DATA.begrippen.filter(function (b) { return b.id === id; })[0]; });
    var zin = afgemaakt ? s.direct.length + " van de " + s.totaal + " had je direct goed." :
      "Je hebt " + s.klaar.length + " van de " + s.totaal + " begrippen geoefend. " + s.direct.length + " had je direct goed.";
    if (p === lijst.length) zin += " Je hebt alle begrippen van deze " + woord() + " geleerd.";
    else {
      var half = lijst.filter(function (b) { return bs(b.id).s === 1; }).length;
      if (half) zin += " " + half + (half === 1 ? " begrip is bijna geleerd. Heb je het op een andere dag weer goed, dan is het geleerd." :
        " begrippen zijn bijna geleerd. Heb je ze op een andere dag weer goed, dan zijn ze geleerd.");
    }
    var door = "<b>Nu ga je de begrippen toepassen.</b> Open de lijst met opgaven bij de begrippen. Kies bij de begrippen die je net hebt geoefend één of twee opgaven en maak die. Begin bij de begrippen die je nog niet goed kende." +
      '<button class="rm-cta bt-licht bt-door-knop" id="btOpgEind">Open de lijst met opgaven</button>';
    actie = vink = null; sluitKnop(true);
    var ids = s.fout.slice();
    s = null;
    doos.innerHTML = '<div class="bt-kaart bt-eind"><h3>' + (afgemaakt ? "Klaar" : "Gestopt") + '</h3><p class="bt-zacht">' + zin + "</p>" +
      '<div class="bt-door">' + door + "</div>" +
      (fout.length ? '<div class="bt-kopje">Nog even oefenen</div><ul class="bt-opg">' + fout.map(function (b) {
        return "<li><span>" + esc(b.begrip) + "</span></li>"; }).join("") + "</ul>" : "") +
      (online() ? '<p class="bt-nummer" id="btEindNr">' + (nieuwNr ? "Je krijgt zo een nummer…" : "Je voortgang is bewaard onder nummer <b>" + esc(st.nummer) + "</b>.") + "</p>" : "") +
      '<button class="rm-cta bt-breed" id="btTerug">Klaar</button>' +
      '<div class="bt-links midden">' +
      (fout.length ? '<button class="bt-link" id="btPdfFout">Opslaan</button>' : "") + "</div></div>";
    document.getElementById("btTerug").onclick = overzicht;
    if (fout.length) document.getElementById("btPdfFout").onclick = function () { pdfDialoog(ids); };
    document.getElementById("btOpgEind").onclick = opgavenDialoog;
    if (nieuwNr) nieuwNummer().then(function (n) {
      st.nummer = n; bewaar(); stuurStand();
      var el = document.getElementById("btEindNr");
      if (el) {
        el.classList.add("nieuw");
        el.innerHTML = "Jouw nummer is <b>" + n + "</b>. Schrijf het op in je schrift. Met dit nummer ga je op een andere computer verder." +
          '<span class="bt-al">Had je al een nummer? <button class="bt-link" id="btAlNr">Vul het in</button></span>';
        document.getElementById("btAlNr").onclick = meenemenDialoog;
      }
    }, function () { var el = document.getElementById("btEindNr"); if (el) el.textContent = ""; });
    doos.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  /* ---------------- schema invullen (einde van een paragraaf) ---------------- */
  // De leerling typt eerst zelf. Na de eerste controle verschijnt een woordenbank (de goede begrippen
  // plus een paar lokkers); klikken op een woord zet het in het vak waar de cursor staat.
  function vakGoed(invoer, goed) {
    var m = norm(invoer).replace(/^(de|het|een) /, "");
    if (!m) return false;
    return goed.some(function (g) {
      g = norm(g);
      var tol = ruim() ? (g.length >= 8 ? 2 : g.length >= 4 ? 1 : 0) : (g.length >= 5 ? 1 : 0);
      return m === g || lev(m, g) <= tol;
    });
  }
  function vak(k) { return '<input class="bt-vak" data-v="' + k + '" autocomplete="off" spellcheck="false" aria-label="Vak invullen">'; }
  function schemaHtml(sc) {
    var f = sc.vast || {};
    if (sc.type === "sectoren") return '<div class="bt-sch-sect">' +
      '<div class="bt-sch-blok">' + vak("links") + '<p><b>bestaat uit</b>' + esc(f.linksBestaat) + '</p><p><b>doel</b>' + esc(f.linksDoel) + '</p><p><b>levert</b>' + vak("levert") + "</p></div>" +
      '<div class="bt-sch-pijlen"><div>' + vak("naarRechts") + '<span class="bt-sch-pijl">→</span></div><div><span class="bt-sch-pijl">←</span>' + vak("naarLinks") + "</div></div>" +
      '<div class="bt-sch-blok">' + vak("rechts") + '<p><b>bestaat uit</b>' + esc(f.rechtsBestaat) + '</p><p><b>doel</b>' + esc(f.rechtsDoel) + '</p><p><b>concurrentie heet</b>' + vak("markt") + "</p></div></div>";
    if (sc.type === "boom-sociale-zekerheid") {
      // Zelfde opbouw als het boek (p. 156): blauwe vakken, gele "betaald met/door"-vakken, pijlen ertussen.
      var blauw = function (id, k, pos) { return '<div class="bt-bz-blauw" id="' + id + '" style="' + pos + '">' + vak(k) + "</div>"; };
      var geel = function (id, label, k, pos) { return '<div class="bt-bz-geel" id="' + id + '" style="' + pos + '"><span>' + label + "</span>" + vak(k) + "</div>"; };
      var vb = function (id, tekst, pos) { return '<div class="bt-bz-vb" id="' + id + '" style="' + pos + '">' + esc(tekst).split(" · ").join("<br>") + "</div>"; };
      return '<div class="bt-bz-wrap"><div class="bt-bz" id="btBoom">' +
        blauw("bzTop", "top", "grid-column:1/4;grid-row:1") +
        blauw("bzVerz", "verz", "grid-column:1/3;grid-row:2") + blauw("bzVoorz", "voorz", "grid-column:3;grid-row:2") +
        geel("bzVerzB", "betaald met:", "verzBetaald", "grid-column:1/3;grid-row:3") + geel("bzVoorzB", "betaald met:", "voorzBetaald", "grid-column:3;grid-row:3") +
        blauw("bzVolks", "volks", "grid-column:1;grid-row:4") + blauw("bzWerkn", "werkn", "grid-column:2;grid-row:4") +
        geel("bzVolksB", "betaald door:", "volksDoor", "grid-column:1;grid-row:5") + geel("bzWerknB", "betaald door:", "werknDoor", "grid-column:2;grid-row:5") +
        vb("bzVolksVb", f.volksVb, "grid-column:1;grid-row:6") + vb("bzWerknVb", f.werknVb, "grid-column:2;grid-row:6") +
        vb("bzVoorzVb", f.voorzVb, "grid-column:3;grid-row:6") +
        '<svg class="bt-bz-pijlen" aria-hidden="true"></svg></div></div>';
    }
    if (sc.type === "drie-tarieven") {
      var lijn = { stijgt: "M14 70 L112 18", gelijk: "M14 44 L112 44", daalt: "M14 18 L112 70" };
      var graf = function (k) {
        return '<div><svg viewBox="0 0 122 88" aria-hidden="true"><path d="M14 6 V78 H118" fill="none" stroke="#1C3A5E" stroke-width="1.6"/>' +
          '<path d="' + lijn[k] + '" stroke="#C57B5C" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
          '<text x="18" y="12" font-size="8.5" fill="#41607F">% belasting</text><text x="82" y="87" font-size="8.5" fill="#41607F">inkomen</text></svg>' + vak(k) + "</div>";
      };
      var zin = esc(f.nlZin || "").split("___");
      return '<div class="bt-sch-drie">' + graf("stijgt") + graf("gelijk") + graf("daalt") + "</div>" +
        '<p class="bt-sch-zin">' + zin[0] + vak("nl") + (zin[1] || "") + "</p>";
    }
    return "";
  }
  // Pijlen tussen de vakken van de boom: van midden-onder naar midden-boven, opnieuw getekend als de breedte verandert.
  var PIJLEN = [["bzTop", "bzVerz"], ["bzTop", "bzVoorz"], ["bzVerz", "bzVerzB"], ["bzVoorz", "bzVoorzB"], ["bzVerzB", "bzVolks"], ["bzVerzB", "bzWerkn"],
    ["bzVolks", "bzVolksB"], ["bzWerkn", "bzWerknB"], ["bzVolksB", "bzVolksVb"], ["bzWerknB", "bzWerknVb"], ["bzVoorzB", "bzVoorzVb"]];
  function pijlenBoom() {
    var boom = document.getElementById("btBoom"); if (!boom) return;
    var svg = boom.querySelector(".bt-bz-pijlen");
    var teken = function () {
      if (!document.body.contains(boom)) return;
      var r0 = boom.getBoundingClientRect();
      svg.setAttribute("viewBox", "0 0 " + r0.width + " " + r0.height);
      svg.innerHTML = '<defs><marker id="bzPunt" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
        '<path d="M0 0 L10 5 L0 10 z" fill="#4D5A9C"/></marker></defs>' +
        PIJLEN.map(function (p) {
          var a = document.getElementById(p[0]).getBoundingClientRect(), b = document.getElementById(p[1]).getBoundingClientRect();
          var x1 = a.left + a.width / 2 - r0.left, y1 = a.bottom - r0.top, x2 = b.left + b.width / 2 - r0.left, y2 = b.top - r0.top - 2;
          if (Math.abs(x1 - x2) < 40) x2 = x1;   // recht naar beneden
          return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#4D5A9C" stroke-width="1.6" marker-end="url(#bzPunt)"/>';
        }).join("");
    };
    teken();
    if (window.ResizeObserver) new ResizeObserver(teken).observe(boom); else window.addEventListener("resize", teken);
  }
  function toonSchema(sc, daarna) {
    if (sc.type === "keten") return toonKeten(sc, daarna);
    if (sc.type === "berekening") return toonBerekening(sc, daarna);
    actie = vink = null; sluitKnop(false);
    var sleutels = Object.keys(sc.vakken), goedVak = {}, eersteKeer = null, bank = null, laatste = null;
    // Eerder (deels) ingevuld? Dan komt dat terug: getypte tekst, goede vakken en de woordenbank.
    st.schemaStand = st.schemaStand || {};
    var stand = st.schemaStand[sc.id] || null;
    doos.innerHTML = '<div class="bt-sessiebalk"><button class="bt-link" id="btStop">' + (daarna ? "Overslaan" : "Stoppen") + "</button>" +
      (stand ? '<span class="bt-zacht klein"><button class="bt-link" id="btSchOpnieuw">Opnieuw beginnen</button></span>' : "") + "</div>" +
      '<div class="bt-kaart bt-schema">' +
      '<div class="bt-kaartkop"><span class="bt-typ">§' + esc(sc.paragraaf) + "</span></div>" +
      '<div class="bt-begrip klein">' + esc(sc.titel) + "</div>" +
      '<p class="bt-zacht">' + esc(sc.opdracht) + " Typ de begrippen zelf. Lukt het niet, klik dan op Controleer: daarna krijg je een woordenbank.</p>" +
      '<div class="bt-sch">' + schemaHtml(sc) + "</div>" +
      '<div class="bt-bank" id="btBank" hidden></div>' +
      '<div class="bt-melding" id="btSchMelding"></div>' +
      knop("Controleer", "btVerder") + "</div>";
    document.getElementById("btStop").onclick = function () { if (daarna) daarna(); else { stuurStand(); overzicht(); } };
    var opnieuw = document.getElementById("btSchOpnieuw");
    if (opnieuw) opnieuw.onclick = function () { delete st.schemaStand[sc.id]; bewaar(); tabelVuil = true; toonSchema(sc, daarna); };
    if (sc.type === "boom-sociale-zekerheid") pijlenBoom();
    var velden = [].slice.call(doos.querySelectorAll(".bt-vak"));
    var bewaarStand = function () {
      var x = { vakken: {}, goed: Object.keys(goedVak), bank: bank !== null, eersteKeer: eersteKeer };
      velden.forEach(function (v) { if (v.value.trim()) x.vakken[v.dataset.v] = v.value; });
      if (!x.goed.length && !Object.keys(x.vakken).length && !x.bank) delete st.schemaStand[sc.id]; else st.schemaStand[sc.id] = x;
      bewaar(); tabelVuil = true;
    };
    velden.forEach(function (v, i) {
      v.addEventListener("focus", function () { laatste = v; });
      v.addEventListener("input", function () { v.classList.remove("fout"); bewaarStand(); });
      v.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        var volgend = velden.slice(i + 1).concat(velden.slice(0, i)).filter(function (x) { return !x.disabled && !x.value.trim(); })[0];
        if (volgend) volgend.focus(); else document.getElementById("btVerder").click();
      });
    });
    if (stand) {
      velden.forEach(function (v) {
        var k = v.dataset.v;
        if ((stand.goed || []).indexOf(k) >= 0 && sc.vakken[k]) { goedVak[k] = true; v.value = sc.vakken[k].goed[0]; v.disabled = true; v.classList.add("goed"); }
        else if (stand.vakken && stand.vakken[k]) v.value = stand.vakken[k];
      });
      if (typeof stand.eersteKeer === "number") eersteKeer = stand.eersteKeer;
    }
    var eerste = velden.filter(function (x) { return !x.disabled && !x.value.trim(); })[0] || velden.filter(function (x) { return !x.disabled; })[0];
    if (eerste) eerste.focus();
    if (stand && stand.bank) maakBank();
    function maakBank() {
      if (bank === null) {
        var woorden = sleutels.map(function (k) { return sc.vakken[k].goed[0]; }).concat(sc.lokkers || []);
        bank = schud(woorden.filter(function (w, i) { return woorden.indexOf(w) === i; }));
      }
      // woorden die al goed in het schema staan, verdwijnen uit de woordenbank
      var gebruikt = Object.keys(goedVak).map(function (k) { return sc.vakken[k].goed[0]; });
      var el = document.getElementById("btBank");
      el.innerHTML = '<span class="bt-zacht klein">Woordenbank: klik op een woord om het in te vullen.</span><div>' +
        bank.filter(function (w) { return gebruikt.indexOf(w) < 0; }).map(function (w) { return '<button class="bt-chip" type="button">' + esc(w) + "</button>"; }).join("") + "</div>";
      el.hidden = false;
      el.querySelectorAll(".bt-chip").forEach(function (c) {
        c.onmousedown = function (e) { e.preventDefault(); };   // focus blijft in het vak
        c.onclick = function () {
          var doel = laatste && !laatste.disabled ? laatste : velden.filter(function (x) { return !x.disabled; })[0];
          if (!doel) return;
          doel.value = c.textContent; doel.classList.remove("fout"); bewaarStand();
          var volgend = velden.filter(function (x) { return !x.disabled && !x.value.trim(); })[0];
          if (volgend) volgend.focus(); else doel.focus();
        };
      });
    }
    document.getElementById("btVerder").onclick = function () {
      var leeg = velden.filter(function (v) { return !v.disabled && !v.value.trim(); });
      if (leeg.length && bank === null && leeg.length === velden.length) { leeg[0].focus(); return; }
      velden.forEach(function (v) {
        if (v.disabled) return;
        var k = v.dataset.v;
        if (vakGoed(v.value, sc.vakken[k].goed)) { goedVak[k] = true; v.value = sc.vakken[k].goed[0]; v.disabled = true; v.classList.add("goed"); }
        else v.classList.add("fout");
      });
      var n = Object.keys(goedVak).length;
      if (eersteKeer === null) eersteKeer = n;
      var m = document.getElementById("btSchMelding");
      if (n < sleutels.length) {
        m.textContent = (sleutels.length - n) + (sleutels.length - n === 1 ? " vak klopt nog niet." : " vakken kloppen nog niet.") + " Verbeter de rode vakken.";
        maakBank(); bewaarStand();
        var fout = velden.filter(function (v) { return !v.disabled; })[0]; if (fout) fout.focus();
        return;
      }
      st.schema = st.schema || {};
      st.schema[sc.id] = { dag: vandaag(), eersteKeer: eersteKeer, van: sleutels.length };
      delete st.schemaStand[sc.id];   // de volgende keer begint het schema leeg
      bewaar();
      if (!daarna) stuurStand();   // in een oefenronde gebeurt dit op het eindscherm
      m.textContent = "";
      document.getElementById("btBank").hidden = true;
      var knopEl = document.getElementById("btVerder");
      knopEl.insertAdjacentHTML("beforebegin", '<div class="bt-goed"><i></i>Helemaal goed</div><p class="bt-zacht">' +
        (eersteKeer === sleutels.length ? "Alles in één keer goed." : eersteKeer + " van de " + sleutels.length + " vakken had je in één keer goed.") +
        " Kijk nog even naar het schema: zo hangen deze begrippen samen.</p>");
      knopEl.textContent = "Verder";
      knopEl.onclick = function () { if (daarna) daarna(); else overzicht(); };
      knopEl.focus();
    };
  }

  /* ---------------- foutmelding ---------------- */
  /* ---------------- keten met keuzes (bijv. §2.4: wat gebeurt er als de rente daalt?) ---------------- */
  // Zelfde opbouw als het boek: vakken met pijlen ertussen; in elk vak kiest de leerling meer/minder of stijgen/dalen.
  // De stand gaat via st.schemaStand (vakken = gekozen woord, goed = goede vakken), net als bij de andere schema's.
  function schemaBegin(sc, daarna, uitleg) {
    actie = vink = null; sluitKnop(false);
    st.schemaStand = st.schemaStand || {};
    var stand = st.schemaStand[sc.id] || null;
    return '<div class="bt-sessiebalk"><button class="bt-link" id="btStop">' + (daarna ? "Overslaan" : "Stoppen") + "</button>" +
      (stand ? '<span class="bt-zacht klein"><button class="bt-link" id="btSchOpnieuw">Opnieuw beginnen</button></span>' : "") + "</div>" +
      '<div class="bt-kaart bt-schema">' +
      '<div class="bt-kaartkop"><span class="bt-typ">§' + esc(sc.paragraaf) + "</span></div>" +
      '<div class="bt-begrip klein">' + esc(sc.titel) + "</div>" +
      '<p class="bt-zacht">' + esc(sc.opdracht) + (uitleg ? " " + uitleg : "") + "</p>";
  }
  function schemaKnoppen(sc, daarna, opnieuwFn) {
    document.getElementById("btStop").onclick = function () { if (daarna) daarna(); else { stuurStand(); overzicht(); } };
    var opnieuw = document.getElementById("btSchOpnieuw");
    if (opnieuw) opnieuw.onclick = function () { delete st.schemaStand[sc.id]; bewaar(); tabelVuil = true; opnieuwFn(); };
  }
  function schemaStandOpslaan(sc, x) {
    if (!x.goed.length && !Object.keys(x.vakken).length) delete st.schemaStand[sc.id]; else st.schemaStand[sc.id] = x;
    bewaar(); tabelVuil = true;
  }
  function schemaAf(sc, daarna, eersteKeer, totaal, tekst) {
    st.schema = st.schema || {};
    st.schema[sc.id] = { dag: vandaag(), eersteKeer: eersteKeer, van: totaal };
    delete st.schemaStand[sc.id];
    bewaar();
    if (!daarna) stuurStand();
    document.getElementById("btSchMelding").textContent = "";
    var knopEl = document.getElementById("btVerder");
    knopEl.insertAdjacentHTML("beforebegin", '<div class="bt-goed"><i></i>' + (tekst || "Schema compleet") + '</div><p class="bt-zacht">' +
      (eersteKeer === totaal ? "Alles in één keer goed." : eersteKeer + " van de " + totaal + " vakken had je in één keer goed.") + "</p>");
    knopEl.textContent = "Verder";
    knopEl.onclick = function () { if (daarna) daarna(); else overzicht(); };
    knopEl.focus();
  }
  // Pijlen van de rechterkant van het ene vak naar de linkerkant van het andere (opnieuw getekend als de breedte verandert).
  function pijlenOpzij(doosEl, paren) {
    var svg = doosEl.querySelector(".bt-kt-pijlen");
    var teken = function () {
      if (!document.body.contains(doosEl)) return;
      var r0 = doosEl.getBoundingClientRect();
      svg.setAttribute("viewBox", "0 0 " + r0.width + " " + r0.height);
      svg.innerHTML = '<defs><marker id="ktPunt" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
        '<path d="M0 0 L10 5 L0 10 z" fill="#1C3A5E"/></marker></defs>' +
        paren.map(function (p) {
          var a = document.getElementById(p[0]).getBoundingClientRect(), b = document.getElementById(p[1]).getBoundingClientRect();
          var x1 = a.right - r0.left + 3, y1 = a.top + a.height / 2 - r0.top, x2 = b.left - r0.left - 4, y2 = b.top + b.height / 2 - r0.top;
          return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#1C3A5E" stroke-width="1.5" marker-end="url(#ktPunt)"/>';
        }).join("");
    };
    teken();
    if (window.ResizeObserver) new ResizeObserver(teken).observe(doosEl); else window.addEventListener("resize", teken);
  }
  function toonKeten(sc, daarna) {
    var stand = (st.schemaStand || {})[sc.id] || null;
    var keuze = function (k, a, b, hoofd) {
      var w = function (x) { return hoofd ? x.charAt(0).toUpperCase() + x.slice(1) : x; };
      return '<span class="bt-kz" data-v="' + k + '"><button type="button" data-w="' + a + '">' + w(a) + '</button><span aria-hidden="true">/</span>' +
        '<button type="button" data-w="' + b + '">' + w(b) + "</button></span>";
    };
    var vakje = function (id, html, pos) { return '<div class="bt-kt-vak" id="' + id + '" style="' + pos + '">' + html + "</div>"; };
    doos.innerHTML = schemaBegin(sc, daarna) +
      '<div class="bt-kt-wrap"><div class="bt-kt" id="btKeten">' +
      vakje("ktRente", "<b>Rente daalt</b>", "grid-column:1;grid-row:1/3") +
      vakje("ktSpA", "Sparen wordt " + keuze("sparenAantr", "meer", "minder") + " aantrekkelijk", "grid-column:2;grid-row:1") +
      vakje("ktLeA", "Lenen wordt " + keuze("lenenAantr", "meer", "minder") + " aantrekkelijk", "grid-column:2;grid-row:2") +
      vakje("ktSp", keuze("sparen", "meer", "minder", true) + " sparen", "grid-column:3;grid-row:1") +
      vakje("ktLe", keuze("lenen", "meer", "minder", true) + " lenen", "grid-column:3;grid-row:2") +
      vakje("ktBest", keuze("besteden", "meer", "minder", true) + " besteden", "grid-column:4;grid-row:1/3") +
      vakje("ktVraag", keuze("vraag", "meer", "minder", true) + " vraag naar producten", "grid-column:5;grid-row:1/3") +
      vakje("ktPrijs", "Prijzen van producten " + keuze("prijzen", "stijgen", "dalen"), "grid-column:6;grid-row:1/3") +
      '<svg class="bt-kt-pijlen" aria-hidden="true"></svg></div></div>' +
      '<div class="bt-melding" id="btSchMelding"></div>' + knop("Controleer", "btVerder") + "</div>";
    schemaKnoppen(sc, daarna, function () { toonKeten(sc, daarna); });
    pijlenOpzij(document.getElementById("btKeten"), [["ktRente", "ktSpA"], ["ktRente", "ktLeA"], ["ktSpA", "ktSp"], ["ktLeA", "ktLe"],
      ["ktSp", "ktBest"], ["ktLe", "ktBest"], ["ktBest", "ktVraag"], ["ktVraag", "ktPrijs"]]);
    var sleutels = Object.keys(sc.vakken), gekozen = {}, goed = {}, eersteKeer = stand && typeof stand.eersteKeer === "number" ? stand.eersteKeer : null;
    var groepen = [].slice.call(doos.querySelectorAll(".bt-kz"));
    var toon = function (g) {
      var k = g.dataset.v;
      g.querySelectorAll("button").forEach(function (b) {
        b.classList.toggle("aan", gekozen[k] === b.dataset.w);
        b.setAttribute("aria-pressed", gekozen[k] === b.dataset.w ? "true" : "false");
        b.disabled = !!goed[k];
      });
      g.classList.toggle("goed", !!goed[k]);
    };
    var opslaan = function () { schemaStandOpslaan(sc, { vakken: gekozen, goed: Object.keys(goed), eersteKeer: eersteKeer }); };
    if (stand) {
      (stand.goed || []).forEach(function (k) { if (sc.vakken[k]) { goed[k] = true; gekozen[k] = sc.vakken[k].goed[0]; } });
      Object.keys(stand.vakken || {}).forEach(function (k) { if (!goed[k]) gekozen[k] = stand.vakken[k]; });
    }
    groepen.forEach(function (g) {
      toon(g);
      g.querySelectorAll("button").forEach(function (b) {
        b.onclick = function () { gekozen[g.dataset.v] = b.dataset.w; g.classList.remove("fout"); toon(g); opslaan(); };
      });
    });
    document.getElementById("btVerder").onclick = function () {
      var m = document.getElementById("btSchMelding");
      var open = sleutels.filter(function (k) { return !gekozen[k]; });
      if (open.length === sleutels.length) { m.textContent = "Kies eerst in elk vak een woord."; return; }
      groepen.forEach(function (g) {
        var k = g.dataset.v; if (goed[k]) return;
        if (gekozen[k] === sc.vakken[k].goed[0]) goed[k] = true; else g.classList.add("fout");
        toon(g);
      });
      var n = Object.keys(goed).length;
      if (eersteKeer === null) eersteKeer = n;
      if (n < sleutels.length) {
        var nog = sleutels.length - n;
        m.textContent = nog + (nog === 1 ? " vak klopt nog niet." : " vakken kloppen nog niet.") + " Verbeter de rode vakken. Volg de pijlen: wat is het gevolg van het vorige vak?";
        opslaan(); return;
      }
      schemaAf(sc, daarna, eersteKeer, sleutels.length, "Helemaal goed");
    };
  }

  /* ---------------- berekening slepen en daarna uitrekenen (bijv. §3.1 consumentenprijs, §3.2 nettoresultaat) ---------------- */
  // Stap 1: de leerling sleept de begrippen in de goede volgorde (de + en − staan er al bij, zoals in het boek).
  // Stap 2 (pas als de volgorde klopt): twee rekenvoorbeelden. Bedragen typen zonder €-teken; 1.250 en 1250 zijn allebei goed.
  function bedrag(t) {
    var s = String(t || "").replace(/[€\s]/g, "").replace(/,-+$/, "").replace(/,$/, "");
    if (!s) return NaN;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "");      // 1.250 of 1.250,50
    s = s.replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
  }
  function toonBerekening(sc, daarna) {
    var stand = (st.schemaStand || {})[sc.id] || null;
    var regelKeys = sc.regels.map(function (r, i) { return "r" + i; });
    var sleutels = Object.keys(sc.vakken), goed = {}, ingevuld = {}, eersteKeer = stand && typeof stand.eersteKeer === "number" ? stand.eersteKeer : null;
    // In één keer goed telt per stap: de volgorde bij de eerste controle, de bedragen bij de eerste controle van de voorbeelden.
    var rekenEerst = stand && typeof stand.rekenEerst === "number" ? stand.rekenEerst : null;
    if (stand) {
      (stand.goed || []).forEach(function (k) { if (sc.vakken[k]) goed[k] = true; });
      Object.keys(stand.vakken || {}).forEach(function (k) { if (!goed[k]) ingevuld[k] = stand.vakken[k]; });
    }
    var volgordeGoed = function () { return regelKeys.every(function (k) { return goed[k]; }); };
    doos.innerHTML = schemaBegin(sc, daarna) +
      '<div class="bt-bk">' + sc.regels.map(function (r, i) {
        return '<div class="bt-bk-regel' + (r.teken ? " streep" : "") + '"><div class="bt-bk-slot" data-v="r' + i + '"></div><span class="bt-bk-teken">' + (r.teken || "") + "</span></div>";
      }).join("") + "</div>" +
      '<div class="bt-bak bt-bk-bak" id="btBkBak"></div>' +
      '<div id="btBkVb"></div>' +
      '<div class="bt-melding" id="btSchMelding"></div>' + knop("Controleer", "btVerder") + "</div>";
    schemaKnoppen(sc, daarna, function () { toonBerekening(sc, daarna); });
    var bak = document.getElementById("btBkBak"), gekozenK = null;
    var opslaan = function () {
      var x = { vakken: {}, goed: Object.keys(goed), eersteKeer: eersteKeer, rekenEerst: rekenEerst };
      doos.querySelectorAll(".bt-bk-slot").forEach(function (s) { var k = s.querySelector(".bt-kaartje"); if (k && !goed[s.dataset.v]) x.vakken[s.dataset.v] = k.textContent; });
      doos.querySelectorAll(".bt-bk-in").forEach(function (v) { if (v.value.trim() && !goed[v.dataset.v]) x.vakken[v.dataset.v] = v.value; });
      schemaStandOpslaan(sc, x);
    };
    var maak = function (tekst) {
      var el = document.createElement("button");
      el.type = "button"; el.className = "bt-kaartje"; el.textContent = tekst; el.draggable = true;
      el.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", tekst); el.classList.add("sleept"); });
      el.addEventListener("dragend", function () { el.classList.remove("sleept"); });
      el.addEventListener("click", function (e) {
        e.stopPropagation(); if (el.disabled) return;
        if (el.parentNode !== bak) { naarBak(el); return; }
        if (gekozenK === el) { el.classList.remove("gekozen"); gekozenK = null; return; }
        if (gekozenK) gekozenK.classList.remove("gekozen");
        gekozenK = el; el.classList.add("gekozen");
      });
      return el;
    };
    var naarBak = function (el) { var s = el.parentNode; el.classList.remove("gekozen"); bak.appendChild(el); if (s && s.classList) s.classList.remove("fout"); opslaan(); };
    var zet = function (el, slot) {
      if (goed[slot.dataset.v]) return;
      var oud = slot.querySelector(".bt-kaartje"); if (oud && oud !== el) naarBak(oud);
      var van = el.parentNode; if (van && van.classList) van.classList.remove("fout");
      el.classList.remove("gekozen"); slot.classList.remove("fout"); slot.appendChild(el); gekozenK = null;
      document.getElementById("btSchMelding").textContent = ""; opslaan();
    };
    var slots = [].slice.call(doos.querySelectorAll(".bt-bk-slot"));
    schud(sc.regels.map(function (r) { return r.tekst; })).forEach(function (w) { bak.appendChild(maak(w)); });
    // terugzetten: goede vakken vast, andere kaartjes op de plek waar ze lagen
    slots.forEach(function (s) {
      var k = s.dataset.v, w = goed[k] ? sc.vakken[k].goed[0] : ingevuld[k];
      if (!w) return;
      var el = [].slice.call(bak.querySelectorAll(".bt-kaartje")).filter(function (x) { return x.textContent === w; })[0];
      if (!el) return;
      s.appendChild(el);
      if (goed[k]) { s.classList.add("goed"); el.disabled = true; el.draggable = false; }
    });
    slots.forEach(function (s) {
      s.addEventListener("dragover", function (e) { e.preventDefault(); s.classList.add("over"); });
      s.addEventListener("dragleave", function () { s.classList.remove("over"); });
      s.addEventListener("drop", function (e) {
        e.preventDefault(); s.classList.remove("over");
        var w = e.dataTransfer.getData("text/plain");
        var el = [].slice.call(doos.querySelectorAll(".bt-bk .bt-kaartje, .bt-bk-bak .bt-kaartje")).filter(function (x) { return x.textContent === w && !x.disabled; })[0];
        if (el) zet(el, s);
      });
      s.addEventListener("click", function () { if (gekozenK) zet(gekozenK, s); });
    });
    bak.addEventListener("dragover", function (e) { e.preventDefault(); });
    bak.addEventListener("drop", function (e) {
      e.preventDefault(); var w = e.dataTransfer.getData("text/plain");
      var el = [].slice.call(doos.querySelectorAll(".bt-bk .bt-kaartje")).filter(function (x) { return x.textContent === w && !x.disabled; })[0]; if (el) naarBak(el);
    });
    var toonVoorbeelden = function () {
      bak.style.display = "none";
      var vb = document.getElementById("btBkVb");
      vb.innerHTML = '<p class="bt-zacht bt-bk-intro">De volgorde klopt. Reken nu deze twee voorbeelden uit. Het €-teken hoef je niet te typen.</p>' +
        sc.voorbeelden.map(function (v, vi) {
          return '<div class="bt-bk-vb"><div class="bt-bk-vbtitel">' + esc(v.titel) + '</div><p class="bt-bk-uitleg">' + esc(v.uitleg) + "</p>" +
            '<div class="bt-bk-tabel">' + v.regels.map(function (r, ri) {
              var k = "v" + vi + "-" + ri;
              var waarde = r.gegeven ? '<span class="bt-bk-gegeven">' + esc(r.bedrag) + "</span>" :
                '<input class="bt-bk-in" data-v="' + k + '" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="' + esc(r.label) + '">';
              return '<div class="bt-bk-rij' + (r.teken ? " streep" : "") + '"><span class="bt-bk-label">' + esc(r.label) + '</span><span class="bt-bk-euro">€</span>' +
                waarde + '<span class="bt-bk-teken">' + (r.teken || "") + "</span></div>";
            }).join("") + "</div></div>";
        }).join("");
      var velden = [].slice.call(vb.querySelectorAll(".bt-bk-in"));
      velden.forEach(function (v, i) {
        var k = v.dataset.v;
        if (goed[k]) { v.value = sc.vakken[k].goed[0]; v.disabled = true; v.classList.add("goed"); }
        else if (ingevuld[k]) v.value = ingevuld[k];
        v.addEventListener("input", function () { v.classList.remove("fout"); opslaan(); });
        v.addEventListener("keydown", function (e) {
          if (e.key !== "Enter") return; e.preventDefault();
          var volgend = velden.slice(i + 1).filter(function (x) { return !x.disabled; })[0];
          if (volgend) volgend.focus(); else document.getElementById("btVerder").click();
        });
      });
      var eerste = velden.filter(function (x) { return !x.disabled && !x.value.trim(); })[0];
      if (eerste) eerste.focus();
    };
    if (volgordeGoed()) toonVoorbeelden();
    document.getElementById("btVerder").onclick = function () {
      var m = document.getElementById("btSchMelding");
      if (!volgordeGoed()) {
        var vol = slots.filter(function (s) { return s.querySelector(".bt-kaartje"); });
        if (!vol.length) { m.textContent = "Sleep eerst de begrippen naar de vakken."; return; }
        slots.forEach(function (s) {
          var k = s.dataset.v, el = s.querySelector(".bt-kaartje"); if (goed[k] || !el) return;
          if (el.textContent === sc.vakken[k].goed[0]) { goed[k] = true; s.classList.add("goed"); el.disabled = true; el.draggable = false; }
          else s.classList.add("fout");
        });
        if (eersteKeer === null) eersteKeer = regelKeys.filter(function (k) { return goed[k]; }).length;
        opslaan();
        if (!volgordeGoed()) {
          var nog = regelKeys.filter(function (k) { return !goed[k]; }).length;
          m.textContent = nog + (nog === 1 ? " vak klopt nog niet." : " vakken kloppen nog niet.") + " Klik op een rood vak om het begrip terug te zetten.";
          return;
        }
        m.textContent = ""; toonVoorbeelden(); return;
      }
      var velden = [].slice.call(doos.querySelectorAll(".bt-bk-in"));
      var leeg = velden.filter(function (v) { return !v.disabled && !v.value.trim(); });
      if (leeg.length === velden.filter(function (v) { return !v.disabled; }).length && leeg.length) { m.textContent = "Vul eerst de bedragen in."; leeg[0].focus(); return; }
      velden.forEach(function (v) {
        var k = v.dataset.v; if (goed[k]) return;
        if (Math.abs(bedrag(v.value) - bedrag(sc.vakken[k].goed[0])) < 0.005) { goed[k] = true; v.value = sc.vakken[k].goed[0]; v.disabled = true; v.classList.add("goed"); v.classList.remove("fout"); }
        else if (v.value.trim()) v.classList.add("fout");
      });
      var n = Object.keys(goed).length;
      if (eersteKeer === null) eersteKeer = regelKeys.length;
      if (rekenEerst === null) rekenEerst = n - regelKeys.length;
      if (n < sleutels.length) {
        var nog = sleutels.length - n;
        m.textContent = nog + (nog === 1 ? " bedrag klopt nog niet of is nog leeg." : " bedragen kloppen nog niet of zijn nog leeg.") + " Kijk naar de + en de −: tel je op of trek je af?";
        opslaan();
        var f = velden.filter(function (v) { return !v.disabled; })[0]; if (f) f.focus();
        return;
      }
      schemaAf(sc, daarna, eersteKeer + rekenEerst, sleutels.length, "Helemaal goed");
    };
  }
  function koppelMeld(b, getypt) {
    var k = doos.querySelector("[data-meld]"); if (!k) return;
    k.onclick = function () {
      dialoog("<h3>Klopt er iets niet?</h3><p>Bij <b>" + esc(b.begrip) + "</b>. Schrijf kort wat er niet klopt. Daarna opent een formulier: klik daar op Verzenden.</p>" +
        '<textarea class="bt-invoer" id="btMeldTekst" placeholder="Bijvoorbeeld: mijn antwoord was goed, maar de trainer keurde het af."></textarea>' +
        '<div class="bt-melding" id="btMeldFout"></div>',
        [["Annuleren", "bt-licht", null], ["Naar het formulier", "", function () {
          var t = document.getElementById("btMeldTekst").value.trim();
          if (!t) { document.getElementById("btMeldFout").textContent = "Schrijf eerst wat er niet klopt."; return false; }
          if (getypt) t += "\n\nMijn antwoord: " + getypt;
          var v = MELD_FORMULIER.velden, q = ["usp=pp_url"];
          [[v.module, MODULE], [v.begrip, b.begrip], [v.melding, t]].forEach(function (x) { if (x[0]) q.push(encodeURIComponent(x[0]) + "=" + encodeURIComponent(x[1])); });
          window.open(MELD_FORMULIER.url + (MELD_FORMULIER.url.indexOf("?") < 0 ? "?" : "&") + q.join("&"), "_blank", "noopener");
        }]]);
      setTimeout(function () { var e = document.getElementById("btMeldTekst"); if (e) e.focus(); }, 30);
    };
  }

  /* ---------------- voortgang meenemen ---------------- */
  // De code is 16 tekens (4 groepjes van 4). Per begrip (in de volgorde van de data) staat erin:
  // 0 = nog niet geleerd, 1 = één dag goed, 2 = geleerd. Daarachter een controlegetal, zodat
  // een overschrijffout wordt herkend. Let op: verander je de begrippenlijst, dan kloppen oude codes niet meer.
  var TEKENS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  // Bij meer dan 48 begrippen past het niet in 16 tekens: dan wordt de code langer (steeds 4 tekens erbij).
  function codeLengte(nB, nS) {
    if (nB === undefined) { nB = DATA.begrippen.length; nS = (DATA.schemas || []).length; }
    var bits = nB * Math.log2(3) + nS + 3; return Math.max(16, Math.ceil(bits / 5 / 4) * 4);
  }
  function maakCode() {
    var n = 0n;
    DATA.begrippen.forEach(function (b) { var x = st.b[b.id]; n = n * 3n + BigInt(x ? Math.min(x.s || 0, 2) : 0); });
    // Schema's (alleen als de module ze heeft): per schema 1 = ingevuld. Modules zonder schema houden dezelfde code.
    (DATA.schemas || []).forEach(function (sc) { n = n * 2n + (st.schema && st.schema[sc.id] ? 1n : 0n); });
    n = n * 8n + n % 7n;
    var t = "";
    for (var i = 0; i < codeLengte(); i++) { t = TEKENS[Number(n % 32n)] + t; n = n / 32n; }
    return t.match(/.{4}/g).join("-");
  }
  // Kwamen er begrippen bij (bijv. voorkennis), dan staat in de data "vorigeCodeIds": de begrippen in de oude
  // volgorde. Een oude code wordt daarmee nog gelezen en omgezet naar de nieuwe volgorde.
  function leesCode(tekst) {
    var t = String(tekst).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
    var nS = (DATA.schemas || []).length;
    var r = decodeer(t, DATA.begrippen.length, nS);
    if (r || !DATA.vorigeCodeIds) return r;
    var oud = decodeer(t, DATA.vorigeCodeIds.length, nS); if (!oud) return null;
    var st3 = DATA.begrippen.map(function (b) { var i = DATA.vorigeCodeIds.indexOf(b.id); return i >= 0 ? oud[i] : 0; });
    st3.schema = oud.schema;
    return st3;
  }
  function decodeer(t, nB, nS) {
    if (t.length !== codeLengte(nB, nS)) return null;
    var n = 0n;
    for (var i = 0; i < t.length; i++) { var k = TEKENS.indexOf(t[i]); if (k < 0) return null; n = n * 32n + BigInt(k); }
    var c = n % 8n, data = n / 8n;
    if (data % 7n !== c) return null;
    var st3 = [], sch = []; for (var q0 = 0; q0 < nS; q0++) sch.push(0);
    for (var q = nS - 1; q >= 0; q--) { sch[q] = Number(data % 2n); data = data / 2n; }
    st3.schema = sch;
    for (var j = nB - 1; j >= 0; j--) { st3[j] = Number(data % 3n); data = data / 3n; }
    if (data !== 0n) return null;
    return st3;
  }
  // Sleeptabellen in de online stand: "marktvormen:1AB-C...". Eerste teken: 1 = helemaal goed gedaan.
  // Daarna per vakje (rij voor rij) het kaartje dat erin ligt, als teken uit TEKENS, of "-" als het leeg is.
  function tabelCode() {
    return (DATA.tabellen || []).map(function (t) {
      var stand = (st.tabelStand || {})[t.id] || {}, gedaan = st.tabel && st.tabel[t.id];
      if (!gedaan && !Object.keys(stand).length) return "";
      var cellen = "";
      t.rijen.forEach(function (rij, ri) { rij.cellen.forEach(function (c, ci) { var x = stand[ri + "-" + ci]; cellen += x ? TEKENS[x[0]] : "-"; }); });
      return t.id + ":" + (gedaan ? "1" : "0") + cellen;
    }).filter(Boolean).join(",");
  }
  function leesTabelCode(tekst) {
    var uit = {};
    String(tekst || "").split(",").forEach(function (deel) {
      var m = deel.match(/^([a-z0-9-]+):([01])(.*)$/); if (!m) return;
      var t = (DATA.tabellen || []).filter(function (x) { return x.id === m[1]; })[0]; if (!t) return;
      var plat = []; t.rijen.forEach(function (rij) { rij.cellen.forEach(function (c) { plat.push(c); }); });
      if (m[3].length !== plat.length) return;                       // tabel is veranderd: niet gebruiken
      var stand = {};
      for (var j = 0; j < m[3].length; j++) {
        var k = TEKENS.indexOf(m[3][j]);
        if (k >= 0 && k < plat.length) stand[Math.floor(j / t.kolommen.length) + "-" + (j % t.kolommen.length)] = [k, plat[k]];
      }
      uit[t.id] = { gedaan: m[2] === "1", stand: stand };
    });
    return uit;
  }
  // Schema's in de online stand: "schema-5-3:1011000000". Per vak 1 = goed ingevuld; getypte tekst gaat niet mee.
  // Als de woordenbank al open stond, komt er een "b" achter.
  function schemaCode() {
    return (DATA.schemas || []).map(function (sc) {
      var x = (st.schemaStand || {})[sc.id]; if (!x) return "";
      return sc.id + ":" + Object.keys(sc.vakken).map(function (k) { return (x.goed || []).indexOf(k) >= 0 ? "1" : "0"; }).join("") + (x.bank ? "b" : "");
    }).filter(Boolean).join(",");
  }
  function leesSchemaCode(tekst) {
    var uit = {};
    String(tekst || "").split(",").forEach(function (deel) {
      var m = deel.match(/^([a-z0-9-]+):([01]+)(b?)$/); if (!m) return;
      var sc = (DATA.schemas || []).filter(function (x) { return x.id === m[1]; })[0]; if (!sc) return;
      var keys = Object.keys(sc.vakken); if (m[2].length !== keys.length) return;   // schema is veranderd
      uit[sc.id] = { vakken: {}, goed: keys.filter(function (k, i) { return m[2][i] === "1"; }), bank: m[3] === "b", eersteKeer: null };
    });
    return uit;
  }
  function voegSamen(st3) {
    var n = 0;
    DATA.begrippen.forEach(function (b, i) {
      var nieuw = st3[i], oud = st.b[b.id] || (st.b[b.id] = { s: 0, dag: "", f: 0 });
      if (nieuw > (oud.s || 0)) { oud.s = nieuw; oud.goedDag = ""; if (!oud.dag) oud.dag = "teruggezet"; n++; }
    });
    var tab = st3.tabellen || {};
    Object.keys(tab).forEach(function (id) {
      st.tabel = st.tabel || {}; st.tabelStand = st.tabelStand || {};
      if (tab[id].gedaan && !st.tabel[id]) { st.tabel[id] = true; n++; }
      var hier = Object.keys(st.tabelStand[id] || {}).length, daar = Object.keys(tab[id].stand).length;
      if (daar > hier) { st.tabelStand[id] = tab[id].stand; n++; }
    });
    (DATA.schemas || []).forEach(function (sc, i) {
      if (st3.schema && st3.schema[i] && !(st.schema && st.schema[sc.id])) { st.schema = st.schema || {}; st.schema[sc.id] = { dag: "teruggezet" }; n++; }
    });
    var sch = st3.schemas || {};
    Object.keys(sch).forEach(function (id) {   // per schema wint de stand met de meeste goede vakken
      st.schemaStand = st.schemaStand || {};
      var hier = st.schemaStand[id], daar = sch[id];
      if (!hier || daar.goed.length > (hier.goed || []).length) { st.schemaStand[id] = daar; n++; }
    });
    bewaar(); return n;
  }
  function meenemenDialoog() {
    if (online()) return onlineDialoog();
    var code = maakCode();
    dialoog("<h3>Voortgang meenemen</h3>" +
      "<p>Dit is jouw code. Schrijf hem op in je schrift, zodat je hem de volgende keer kunt invullen.</p>" +
      '<div class="bt-codeblok">' + code + "</div>" +
      '<p class="bt-tweede"><b>Code invullen.</b> Heb je eerder op een andere computer geoefend? Vul hier die code in.</p>' +
      '<input class="bt-invoer bt-codeveld" id="btPlak" placeholder="' + code.replace(/[0-9A-Z]/g, "X") + '" autocomplete="off" spellcheck="false" maxlength="' + (code.length + 8) + '">' +
      '<div class="bt-melding" id="btMeeMelding"></div>',
      [["Sluiten", "bt-licht", null], ["Zet terug", "", function () {
        var tekst = document.getElementById("btPlak").value, m = document.getElementById("btMeeMelding");
        var d = leesCode(tekst);
        if (!d) { m.textContent = tekst.trim() ? "Deze code klopt niet. Kijk nog eens of je hem goed hebt overgenomen." : "Vul eerst je code in."; return false; }
        var n = voegSamen(d);
        overzicht();
        setTimeout(function () {
          dialoog("<h3>Voortgang teruggezet</h3><p>" + (n ? n + (n === 1 ? " begrip is" : " begrippen zijn") + " bijgewerkt." : "Je had hier al dezelfde voortgang.") + "</p>", [["Klaar", "", null]]);
        }, 0);
      }]]);
    var v = document.getElementById("btPlak");
    v.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); document.querySelector('#btDialoog [data-k="1"]').click(); } });
  }

  /* ---------------- voortgang online (nummer van 5 cijfers) ---------------- */
  // Is VOORTGANG_GOOGLE ingevuld, dan krijgt een leerling een nummer van 5 cijfers. De stand gaat via een
  // Google Formulier naar een spreadsheet en wordt daar met dat nummer weer opgehaald (zie docs/google-formulieren.md).
  // In de spreadsheet staat per regel: "nummer|module|code". Er staan geen namen in.
  function online() { return !!(VOORTGANG_GOOGLE.formulier && VOORTGANG_GOOGLE.veld && VOORTGANG_GOOGLE.spreadsheet); }
  function standBody() {
    var body = new URLSearchParams(), tc = tabelCode(), sc = schemaCode();
    // nummer|module|code|tabellen|schema's (de laatste twee alleen als ze er zijn)
    body.append(VOORTGANG_GOOGLE.veld, st.nummer + "|" + MODULE + "|" + maakCode().replace(/-/g, "") + (tc || sc ? "|" + tc : "") + (sc ? "|" + sc : ""));
    return body;
  }
  // Bij het sluiten van de pagina: nog snel versturen (sendBeacon werkt ook als de pagina al weggaat)
  var tabelVuil = false;   // tabel of schema veranderd sinds de laatste keer versturen
  function stuurStandBijSluiten() {
    if (online() && st && st.nummer && navigator.sendBeacon) { try { navigator.sendBeacon(VOORTGANG_GOOGLE.formulier, standBody()); } catch (e) {} }
  }
  function stuurStand() {
    if (!online() || !st.nummer) return Promise.resolve(false);
    var body = standBody();
    return fetch(VOORTGANG_GOOGLE.formulier, { method: "POST", mode: "no-cors", body: body })
      .then(function () { tabelVuil = false; st.verstuurd = new Date().toISOString(); bewaar(); return true; }, function () { return false; });
  }
  var vraagTeller = 0;
  function vraagSheet(query) {
    // JSONP via de visualisatie-API van Google, zodat er geen CORS-probleem is
    return new Promise(function (ok, nee) {
      var naam = "__rmBt" + (++vraagTeller) + Date.now(), sc = document.createElement("script"), klaar = false;
      var stop = function () { klaar = true; delete window[naam]; sc.remove(); };
      window[naam] = function (r) {
        stop();
        if (!r || r.status === "error") return nee(new Error("sheet"));
        ok((r.table.rows || []).map(function (rij) { return rij.c[0] && rij.c[0].v; }).filter(Boolean));
      };
      sc.onerror = function () { if (!klaar) { stop(); nee(new Error("net")); } };
      setTimeout(function () { if (!klaar) { stop(); nee(new Error("tijd")); } }, 10000);
      sc.src = "https://docs.google.com/spreadsheets/d/" + VOORTGANG_GOOGLE.spreadsheet + "/gviz/tq?tqx=responseHandler:" + naam +
        (VOORTGANG_GOOGLE.tabblad ? "&gid=" + VOORTGANG_GOOGLE.tabblad : "") +
        "&tq=" + encodeURIComponent(query);
      document.head.appendChild(sc);
    });
  }
  function haalStand(nummer) {
    return vraagSheet("select B where B starts with '" + nummer + "|" + MODULE + "|' order by A desc limit 1")
      .then(function (r) {
        if (!r.length) return null;
        var delen = String(r[0]).split("|"), d = leesCode(delen[2]);
        if (d) { d.tabellen = leesTabelCode(delen[3]); d.schemas = leesSchemaCode(delen[4]); }
        return d;
      });
  }
  function nieuwNummer(poging) {
    var n = String(10000 + Math.floor(Math.random() * 90000));
    return vraagSheet("select B where B starts with '" + n + "|' limit 1").then(function (r) {
      if (r.length && (poging || 0) < 5) return nieuwNummer((poging || 0) + 1);
      return n;
    });
  }
  // Voortgang ophalen bij een nummer (vanuit de balk op het overzicht of vanuit de dialoog)
  function ophalen(invoer, m) {
    var v = String(invoer).replace(/\D/g, "");
    if (v.length !== 5) { m.textContent = "Een nummer heeft 5 cijfers."; return; }
    m.textContent = "Even ophalen…";
    haalStand(v).then(function (d) {
      if (!d) { m.textContent = "Bij dit nummer vinden we niets. Heb je het goed overgenomen?"; return; }
      var n = voegSamen(d);
      st.nummer = v; bewaar(); stuurStand();
      overzicht();
      dialoog("<h3>Voortgang opgehaald</h3><p>" + (n ? "Je voortgang is bijgewerkt." : "Je had hier al dezelfde voortgang.") +
        " Je nummer is <b>" + v + "</b>.</p>", [["Klaar", "", null]]);
    }, function () { m.textContent = "Het lukt nu niet om je voortgang op te halen. Probeer het later opnieuw."; });
  }
  function onlineDialoog() {
    var geenNet = "Het lukt nu niet om je voortgang op te halen. Probeer het later opnieuw.";
    var toon = function (nummer) {
      dialoog("<h3>Voortgang meenemen</h3>" +
        "<p>Dit is jouw nummer. Schrijf het op in je schrift. Je voortgang wordt na elke oefenronde bewaard.</p>" +
        '<div class="bt-codeblok" id="btNummer">' + (nummer || "…") + "</div>" +
        '<div class="bt-melding" id="btNrMelding"></div>' +
        '<p class="bt-tweede"><b>Nummer invullen.</b> Heb je eerder op een andere computer geoefend? Vul hier je nummer in.</p>' +
        '<input class="bt-invoer bt-codeveld" id="btPlak" placeholder="12345" inputmode="numeric" autocomplete="off" maxlength="5">' +
        '<div class="bt-melding" id="btMeeMelding"></div>',
        [["Sluiten", "bt-licht", null], ["Ophalen", "", function () {
          ophalen(document.getElementById("btPlak").value, document.getElementById("btMeeMelding"));
          return false;
        }]]);
      var veld = document.getElementById("btPlak");
      veld.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); document.querySelector('#btDialoog [data-k="1"]').click(); } });
    };
    // Na het versturen kijken of de stand echt in de spreadsheet staat
    var controleer = function () {
      stuurStand().then(function () { return new Promise(function (ok) { setTimeout(ok, 3500); }); })
        .then(function () { return haalStand(st.nummer); })
        .then(function (d) {
          var m = document.getElementById("btNrMelding"); if (!m) return;
          m.textContent = d ? "" : "Opslaan lukt nu niet. Je kunt gewoon verder oefenen.";
          var nr = document.getElementById("btNummer"); if (d && nr) nr.classList.add("bewaard");
        }, function () { var m = document.getElementById("btNrMelding"); if (m) m.textContent = geenNet; });
    };
    if (st.nummer) { toon(st.nummer); controleer(); return; }
    toon(null);
    nieuwNummer().then(function (n) {
      st.nummer = n; bewaar(); controleer();
      var el = document.getElementById("btNummer"); if (el) el.textContent = n;
    }, function () {
      var el = document.getElementById("btNummer"); if (el) el.textContent = "—";
      var m = document.getElementById("btNrMelding"); if (m) m.textContent = geenNet;
    });
  }

  /* ---------------- dialoog ---------------- */
  function dialoog(html, knoppen) {
    var oud = document.getElementById("btDialoog"); if (oud) oud.remove();
    var w = document.createElement("div");
    w.className = "bt-scherm"; w.id = "btDialoog";
    w.innerHTML = '<div class="bt-dialoog">' + html + '<div class="bt-rij rechts">' + knoppen.map(function (k, i) {
      return '<button class="rm-cta ' + k[1] + '" data-k="' + i + '">' + k[0] + "</button>"; }).join("") + "</div></div>";
    document.body.appendChild(w);
    w.addEventListener("click", function (e) { if (e.target === w) w.remove(); });
    w.querySelectorAll("[data-k]").forEach(function (el) {
      el.onclick = function () { var f = knoppen[+el.dataset.k][2]; if (f && f() === false) return; w.remove(); };
    });
    return w;
  }

  /* ---------------- pdf ---------------- */
  function pdfDialoog(vast) {
    dialoog("<h3>Opslaan als pdf</h3><p>" + (vast ? "De begrippen die je deze keer nog niet goed had, met de opgaven erbij." :
      "Alle begrippen die je nog niet hebt geleerd, met de opgaven erbij.") + "</p>" +
      '<label class="bt-label" for="btNaam">Je naam (komt bovenaan, mag leeg blijven)</label><input class="bt-invoer" id="btNaam" autocomplete="off" value="' + esc(st.naam || "") + '">' +
      '<div class="bt-melding" id="btPdfMelding"></div>',
      [["Annuleren", "bt-licht", null], ["Download pdf", "", function () {
        st.naam = document.getElementById("btNaam").value.trim(); bewaar();
        var ids = vast || DATA.begrippen.filter(function (b) { return actief(b) && bs(b.id).s < 2 && bs(b.id).dag; }).map(function (b) { return b.id; });
        var m = document.getElementById("btPdfMelding");
        if (!ids.length) { m.textContent = "Er zijn nog geen begrippen voor deze lijst. Oefen eerst een keer."; return false; }
        if (!window.jspdf) { m.textContent = "De pdf-maker is nog niet geladen. Probeer het zo nog eens."; return false; }
        maakPdf(ids, st.naam);
      }]]);
  }

  function regels(doc, b, breedte) {
    var stukken = [], cur = 0;
    b.elementen.map(function (e) { return { e: e, p: b.definitie.indexOf(e.tekst) }; })
      .filter(function (x) { return x.p >= 0; }).sort(function (x, y) { return x.p - y.p; })
      .forEach(function (x) {
        if (x.p < cur) return;
        if (x.p > cur) stukken.push([b.definitie.slice(cur, x.p), false]);
        stukken.push([x.e.tekst, true]); cur = x.p + x.e.tekst.length;
      });
    if (cur < b.definitie.length) stukken.push([b.definitie.slice(cur), false]);
    var woorden = [];
    stukken.forEach(function (st2) { st2[0].split(/(\s+)/).forEach(function (w) { if (w) woorden.push([w, st2[1]]); }); });
    var out = [[]], w = 0;
    woorden.forEach(function (x) {
      doc.setFont("helvetica", x[1] ? "bold" : "normal");
      var bw = doc.getTextWidth(x[0]);
      if (w + bw > breedte && x[0].trim()) { out.push([]); w = 0; }
      if (!out[out.length - 1].length && !x[0].trim()) return;
      out[out.length - 1].push(x); w += bw;
    });
    return out;
  }

  function maakPdf(ids, naam) {
    var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    var L = 20, B = 170, y = 24;
    function ruimte(h) { if (y + h > 280) { doc.addPage(); y = 22; } }
    doc.setFont("helvetica", "bold"); doc.setFontSize(17);
    doc.text(naam ? "Begrippen om te leren: " + naam : "Begrippen om te leren", L, y); y += 7;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(70);
    var datum = new Date().toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
    doc.text("Economie " + (DATA.klas || "4 havo") + " · " + moduleNr() + ": " + titelNu() + " · " + datum, L, y); y += 9;
    doc.setTextColor(0); doc.setFontSize(10.5);
    var intro = doc.splitTextToSize("Leer deze definities: de vetgedrukte onderdelen moeten in je antwoord staan.", B);
    doc.text(intro, L, y); y += intro.length * 5 + 4;
    var groepen = [];
    hfsten().forEach(function (h) {
      if (perPar()) (h.paragrafen || []).forEach(function (p) { groepen.push({ nr: p.nr, titel: parKop(p) }); });
      else groepen.push({ nr: h.nr, titel: "Hoofdstuk " + h.nr + ": " + h.titel });
    });
    groepen.forEach(function (h) {
      var lijst = DATA.begrippen.filter(function (b) { return eenheidVan(b) === h.nr && ids.indexOf(b.id) >= 0; })
        .sort(function (a, b) { return bs(b.id).f - bs(a.id).f; });
      if (!lijst.length) return;
      ruimte(16);
      doc.setFont("helvetica", "bold"); doc.setFontSize(12);
      doc.text(h.titel, L, y); y += 2;
      doc.setLineWidth(0.2); doc.line(L, y, L + B, y); y += 6;
      lijst.forEach(function (b) {
        doc.setFontSize(10.5);
        var r = regels(doc, b, B);
        doc.setFont("helvetica", "italic"); doc.setFontSize(9.5);
        var weet = b.weetje || (b.kenmerken ? b.kenmerken + "." : "");
        var ex = (weet ? doc.splitTextToSize("Goed om te weten: " + weet, B) : []).concat(doc.splitTextToSize("Oefen: " + opgaven(b) + ".", B));
        ruimte(6 + r.length * 4.9 + ex.length * 4.3 + 4);
        doc.setFontSize(10.5); doc.setFont("helvetica", "bold"); doc.text(b.begrip, L, y); y += 5;
        r.forEach(function (regel) {
          var x = L;
          regel.forEach(function (w) { doc.setFont("helvetica", w[1] ? "bold" : "normal"); doc.text(w[0], x, y); x += doc.getTextWidth(w[0]); });
          y += 4.9;
        });
        doc.setFont("helvetica", "italic"); doc.setFontSize(9.5); doc.setTextColor(70);
        doc.text(ex, L, y); y += ex.length * 4.3 + 4; doc.setTextColor(0);
      });
      y += 2;
    });
    ruimte(12);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10.5);
    doc.text("Oefen deze begrippen morgen opnieuw in de begrippentrainer op remendel.nl.", L, y + 2);
    doc.save("begrippen-" + MODULE.toLowerCase() + (naam ? "-" + naam.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "") + ".pdf");
  }

  /* ---------------- sneltoetsen ---------------- */
  window.addEventListener("pagehide", function () { if (tabelVuil) { stuurStandBijSluiten(); tabelVuil = false; } });
  document.addEventListener("keydown", function (e) {
    if (document.getElementById("btDialoog")) return;
    if (e.target.matches && e.target.matches("textarea, input")) return;
    if (!doos.querySelector(".bt-kaart") || doos.querySelector(".bt-eind")) return;
    if ((e.key === " " || e.key === "Enter") && (actie || document.getElementById("btVerder"))) {
      e.preventDefault();
      if (actie) actie(); else document.getElementById("btVerder").click();
    } else if (vink && /^[1-4]$/.test(e.key)) { vink(+e.key - 1); }
  });

  /* ---------------- directe link: begrippentrainer.html?module=PE-M3 ---------------- */
  var gevraagd = new URLSearchParams(location.search).get("module"), gevraagdH = +new URLSearchParams(location.search).get("h") || null;
  if (gevraagd) {
    var item = null;
    (window.KEUZE_DATA || []).forEach(function (n) { n.klassen.forEach(function (k) { (k.items || []).forEach(function (i) { if (i.module === gevraagd && (!gevraagdH || i.hoofdstuk === gevraagdH) && !item) item = i; }); }); });
    if (item) {
      document.addEventListener("DOMContentLoaded", function () {
        var v = document.getElementById("oefViewer"), t = document.getElementById("oefViewerTitel");
        if (t) t.textContent = item.titel;
        if (v) v.hidden = false;
        openModule(item.module, item.hoofdstuk);
      });
    }
  }
})();
