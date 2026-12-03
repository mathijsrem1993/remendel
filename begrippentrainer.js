// ============================================================================
// Begrippentrainer
// ============================================================================
// Werkwijze per begrip: in je hoofd ophalen, definitie tonen, de kernelementen
// afvinken die je had. Ongeveer 1 op de 5 begrippen is een typvraag: dan vinkt
// de trainer zelf aan wat hij herkent. Mis je een element, dan schrijf je de
// definitie over (lezen, tekst verdwijnt, uit je hoofd typen) en komt het begrip
// later in de sessie terug. Een begrip is geleerd na twee sessies op verschillende
// dagen direct goed (twee sessies op dezelfde dag tellen als één).
// Een sessie bevat altijd alle begrippen van het hoofdstuk. Na de sessie: door naar de opgaven.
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
  function moduleNr() { var m = MODULE.match(/M(\d+)/); return m ? "Module " + m[1] : MODULE; }

  /* ---------------- tekst vergelijken ---------------- */
  function norm(t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/&/g, " en ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function lev(a, b) {
    var m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    var v = []; for (var j = 0; j <= n; j++) v[j] = j;
    for (var i = 1; i <= m; i++) { var r = [i]; for (j = 1; j <= n; j++) r[j] = Math.min(v[j] + 1, r[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = r; }
    return v[n];
  }
  // Staat dit woord (of het begin ervan) in de tekst? "woord$" = precies dat woord.
  // Tikfouten: een woord van 5 letters of meer mag één letter verschillen (bijv. "homgeen", "konsument").
  // Zinsdelen van meer woorden mogen tot twee extra woorden ertussen hebben ("niet worden meegerekend").
  function lijkt(w, a) {
    if (w.indexOf(a) === 0) return true;
    if (a.length < 5) return false;
    for (var L = a.length - 1; L <= a.length + 1; L++) if (w.length >= L && lev(w.slice(0, L), a) <= 1) return true;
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
    var zonder = ontkend ? t : t.replace(/(^| )(niet|geen) [a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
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
  function inHoofdstuk(h) { return DATA.begrippen.filter(function (b) { return b.hoofdstuk === h && actief(b); }); }
  /* ---------------- module openen (aangeroepen door keuzemenu.js) ---------------- */
  window.KEUZE_TOON = function (item) { openModule(item.module); };
  window.KEUZE_SLUIT = function () { s = null; actie = vink = null; doos.innerHTML = ""; };

  function openModule(code) {
    MODULE = code;
    doos.innerHTML = '<p class="bt-zacht">Begrippen laden...</p>';
    var klaar = function (data) {
      DATA = data; st = laad(); overzicht();
      // Met een nummer: haal de stand van andere computers op (stil, alleen als er iets bij komt)
      if (online() && st.nummer) haalStand(st.nummer).then(function (d) {
        if (d && voegSamen(d) && !s) overzicht();
      }, function () {});
    };
    if (cache[code]) return klaar(cache[code]);
    fetch("begrippen-" + code + ".json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) { cache[code] = d; klaar(d); })
      .catch(function () { doos.innerHTML = '<p class="bt-zacht">De begrippen konden niet worden geladen. Probeer het later nog eens.</p>'; });
  }

  /* ---------------- overzicht ---------------- */
  function overzicht() {
    s = null; actie = vink = null; sluitKnop(true);
    var rijen = DATA.hoofdstukken.map(function (h) {
      var lijst = inHoofdstuk(h.nr);
      if (!lijst.length) return "";
      var p = lijst.filter(function (b) { return bs(b.id).s >= 2; }).length;
      var half = lijst.filter(function (b) { return bs(b.id).s === 1; }).length;
      var knop = '<button class="rm-cta" data-h="' + h.nr + '">Oefenen <span class="rm-arrow" aria-hidden="true">→</span></button>';
      return '<div class="bt-hfst"><div class="bt-hfst-tekst"><div class="bt-hfst-naam">Hoofdstuk ' + h.nr + ' <span>' + esc(h.titel) + '</span></div>' +
        '<div class="bt-balk dun"><b style="width:' + (p / lijst.length * 100) + '%"></b><i style="width:' + (half / lijst.length * 100) + '%"></i></div>' +
        '<div class="bt-zacht klein">' + p + " van " + lijst.length + ' <button class="bt-woord" data-uitleg="geleerd">geleerd</button>' +
        (half ? " · " + half + ' <button class="bt-woord" data-uitleg="bijna">bijna</button>' : "") + "</div></div>" + knop + "</div>" +
        (DATA.tabellen || []).filter(function (t) { return t.na_hoofdstuk === h.nr; }).map(tabelRij).join("");
    }).join("");
    var nogNiets = !DATA.begrippen.some(function (b) { return bs(b.id).dag; });
    var balk = online() && !st.nummer;
    var nrLink = online() ? (st.nummer ? '<button class="bt-link" id="btMeeKnop">Jouw nummer: ' + esc(st.nummer) + "</button>" :
      (nogNiets ? "" : '<button class="bt-link" id="btMeeKnop">Voortgang meenemen</button>')) :
      '<button class="bt-link" id="btMeeKnop">Voortgang meenemen</button>';
    doos.innerHTML =
      '<p class="bt-zacht bt-stap1">Begrippen kennen is stap 1. In de toets gebruik je ze in een nieuwe situatie.</p>' +
      (nogNiets ? '<p class="bt-zacht bt-intro">Je ziet een begrip, zegt de definitie en kijkt of je hem goed had. Een begrip is geleerd als je het op twee dagen goed hebt.</p>' : "") +
      (balk ? '<div class="bt-ophaal"><label for="btNrIn">Al eerder geoefend? Vul je nummer in.</label>' +
        '<input class="bt-invoer bt-codeveld" id="btNrIn" placeholder="12345" inputmode="numeric" autocomplete="off" maxlength="5">' +
        '<button class="rm-cta bt-licht" id="btNrOphalen">Ophalen</button><div class="bt-melding" id="btNrInMelding"></div></div>' : "") +
      '<div class="bt-hfsten">' + rijen + "</div>" +
      '<div class="bt-links"><button class="bt-link" id="btUitlegKnop">Hoe werkt het?</button><button class="bt-link" id="btOpgKnop">Welke opgaven maken?</button>' + nrLink + "</div>" +
      '<div class="bt-uitleg" id="btUitleg" hidden>' +
      "<p><b>Zo werkt het.</b> Je ziet een begrip en zegt de definitie in je hoofd of hardop. Daarna vink je aan welke onderdelen je wist. Soms typ je de definitie.</p>" +
      "<p><b>Iets gemist?</b> Dan schrijf je de definitie over uit je hoofd. Het begrip komt later nog een keer terug.</p>" +
      "<p><b>Geleerd.</b> Heb je een begrip op twee verschillende dagen direct goed, dan heb je het geleerd. Daarna oefen je het in de opgaven.</p>" +
      (online() ? "<p><b>Andere computer?</b> Na je eerste oefenronde krijg je een nummer. Vul dat in op een andere computer, dan gaat je voortgang mee.</p>" :
        "<p><b>Andere computer?</b> Klik op Voortgang meenemen. Je krijgt een code die je op een andere computer invult.</p>") +
      '<p class="bt-klein">Sneltoetsen: spatie, 1 t/m 4 en Enter. <button class="bt-link" id="btWisKnop">Voortgang wissen</button></p></div>';
    doos.querySelectorAll("[data-h]").forEach(function (k) { k.onclick = function () { startSessie(+k.dataset.h); }; });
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
        [["Annuleren", "bt-licht", null], ["Wissen", "bt-terra", function () { var naam = st.naam; st = { v: 3, b: {}, steek: {}, naam: naam, nummer: st.nummer }; bewaar(); overzicht(); }]]);
    };
  }

  /* ---------------- sleeptabel (bijv. overzicht marktvormen) ---------------- */
  // Leerling sleept kenmerken naar de juiste cel. Klikken werkt ook: klik op een kenmerk en dan op een vakje.
  // Gelijke teksten (bijv. "Homogeen") zijn uitwisselbaar: een kenmerk is goed als de tekst in die cel hoort.
  function tabelRij(t) {
    var gedaan = st.tabel && st.tabel[t.id];
    return '<div class="bt-hfst bt-tabelrij"><div class="bt-hfst-tekst"><div class="bt-hfst-naam">' + esc(t.titel) + "</div>" +
      '<div class="bt-zacht klein">' + (gedaan ? "Helemaal goed gedaan. Oefen hem gerust nog een keer." : "Sleep de kenmerken naar de juiste marktvorm.") + "</div></div>" +
      '<button class="rm-cta' + (gedaan ? " bt-licht" : "") + '" data-tabel="' + esc(t.id) + '">Oefenen <span class="rm-arrow" aria-hidden="true">→</span></button></div>';
  }
  function tabelOefening(t) {
    s = null; actie = vink = null; sluitKnop(false);
    var kaartjes = [];
    t.rijen.forEach(function (r) { r.cellen.forEach(function (c) { kaartjes.push(c); }); });
    kaartjes = schud(kaartjes.map(function (c, i) { return { id: i, tekst: c }; }));
    var gekozen = null;
    var cel = function (ri, ci) { return '<div class="bt-cel" data-r="' + ri + '" data-c="' + ci + '"></div>'; };
    doos.innerHTML = '<div class="bt-sleep">' +
      '<div class="bt-sessiebalk"><button class="bt-link" id="btTabelTerug">Stoppen</button><span class="bt-zacht klein" id="btTabelTeller"></span></div>' +
      '<h3 class="bt-sleep-titel">' + esc(t.titel) + "</h3>" +
      '<p class="bt-zacht">' + esc(t.uitleg) + "</p>" +
      '<div class="bt-tabelwrap"><div class="bt-tabel" style="grid-template-columns: 11em repeat(' + t.kolommen.length + ', minmax(7.5em, 1fr))">' +
      '<div class="bt-th">Marktvorm</div>' + t.kolommen.map(function (k) { return '<div class="bt-th">' + esc(k) + "</div>"; }).join("") +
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
      if (c && c.classList) c.classList.remove("fout", "goed"); tel();
    };
    var zet = function (el, c) {
      var oud = c.querySelector(".bt-kaartje"); if (oud && oud !== el) terug(oud);
      var van = el.parentNode; if (van && van.classList && van.classList.contains("bt-cel")) van.classList.remove("fout", "goed");
      el.classList.remove("gekozen", "fout", "goed"); c.classList.remove("fout", "goed"); c.appendChild(el); gekozen = null;
      document.getElementById("btTabelMelding").textContent = ""; tel();
    };
    var tel = function () {
      var n = doos.querySelectorAll(".bt-cel .bt-kaartje").length, tot = doos.querySelectorAll(".bt-cel").length;
      document.getElementById("btTabelTeller").textContent = n + " / " + tot + " geplaatst";
    };
    kaartjes.forEach(function (k) { bak.appendChild(maak(k)); });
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
    document.getElementById("btTabelTerug").onclick = overzicht;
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
        st.tabel = st.tabel || {}; st.tabel[t.id] = true; bewaar();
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
    geleerd: "Geleerd: je had dit begrip op twee verschillende dagen direct goed.",
    bijna: "Bijna: je had dit begrip één dag direct goed. Heb je het op een andere dag weer direct goed, dan is het geleerd."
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

  // Welke opgaven horen bij de begrippen die je nog niet hebt geleerd?
  function opgavenDialoog() {
    var open = DATA.begrippen.filter(function (b) { return actief(b) && bs(b.id).s < 2 && bs(b.id).dag; });
    if (!open.length) {
      return dialoog("<h3>Welke opgaven maken?</h3><p>" + (DATA.begrippen.some(function (b) { return bs(b.id).dag; }) ?
        "Je hebt alle begrippen die je hebt geoefend al geleerd. Mooi! Ga verder met de opgaven in je oefenboekje." :
        "Oefen eerst een keer. Daarna zie je hier welke opgaven bij jouw begrippen horen.") + "</p>", [["Sluiten", "", null]]);
    }
    var html = DATA.hoofdstukken.map(function (h) {
      var l = open.filter(function (b) { return b.hoofdstuk === h.nr; });
      if (!l.length) return "";
      return '<div class="bt-kopje">Hoofdstuk ' + h.nr + '</div><ul class="bt-opg">' + l.map(function (b) {
        var o = opgaven(b); return "<li><span>" + esc(b.begrip) + "</span><span>" + esc(o ? o.charAt(0).toUpperCase() + o.slice(1) : "Geen opgave gevonden") + "</span></li>"; }).join("") + "</ul>";
    }).join("");
    dialoog("<h3>Welke opgaven maken?</h3><p>Bij de begrippen die je nog niet hebt geleerd.</p>" + html,
      [["Opslaan", "bt-licht", function () { setTimeout(function () { pdfDialoog(null); }, 0); }], ["Sluiten", "", null]]);
  }

  /* ---------------- sessie ---------------- */
  function startSessie(h) {
    var lijst = schud(inHoofdstuk(h).map(function (b) { return b.id; }));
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
      toon(kaartKop(b, "typ") + '<div class="bt-begrip">' + esc(b.begrip) + '</div><p class="bt-zacht">' +
        (kanParaat ? "Typ de definitie. Heb je hem goed, dan heb je dit begrip geleerd." : "Typ de definitie in je eigen woorden.") + "</p>" +
        '<textarea class="bt-invoer" id="btTyp" spellcheck="false" autocomplete="off"></textarea>' + knop("Controleer", "btVerder"));
      var t = document.getElementById("btTyp");
      geenPlakken(t); t.focus();
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); document.getElementById("btVerder").click(); } });
      document.getElementById("btVerder").onclick = function () { if (!t.value.trim()) return t.focus(); check(b, t.value.trim()); };
      actie = null; vink = null;
    } else {
      toon(kaartKop(b, s.fout.indexOf(b.id) >= 0 ? "terug" : null) + '<div class="bt-begrip">' + esc(b.begrip) + '</div><p class="bt-zacht">Zeg de definitie in je hoofd of hardop.</p>' + knop("Toon definitie", "btVerder"));
      document.getElementById("btVerder").onclick = function () { check(b, null); };
      actie = function () { check(b, null); }; vink = null;
    }
  }

  function weetje(b) {
    var t = b.weetje || b.kenmerken;
    var meld = MELD_FORMULIER.url ? '<button class="bt-link bt-meld" data-meld="' + esc(b.id) + '">Klopt er iets niet?</button>' : "";
    if (!t && !meld) return "";
    return '<div class="bt-onder">' + (t ? '<details class="bt-weet"><summary>Goed om te weten</summary><p>' + esc(t) + "</p></details>" : "<span></span>") + meld + "</div>";
  }

  function check(b, getypt) {
    var auto = getypt !== null;
    var aan = b.elementen.map(function (e) { return auto ? heeftElement(getypt, e) : false; });
    toon(kaartKop(b, auto ? "typ" : null) + '<div class="bt-begrip klein">' + esc(b.begrip) + "</div>" +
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

  // Eén opgave om het begrip toe te passen: liefst uit het oefenboekje, anders uit het boek.
  function eersteOpgave(b) {
    var o = b.opgaven || {};
    if (o.oefenboekje && o.oefenboekje.length) return "opgave " + o.oefenboekje[0] + " uit het oefenboekje";
    if (o.boek && o.boek.length) return o.boek[0].replace("opg.", "opgave") + " uit het boek";
    return "een opgave uit hoofdstuk " + b.hoofdstuk;
  }
  // Twee opgaven uit het oefenboekje die bij deze begrippen horen (die het vaakst voorkomen), anders uit het boek.
  function sessieOpgaven(lijst) {
    function top(veld) {
      var tel = {};
      lijst.forEach(function (b) { ((b.opgaven || {})[veld] || []).forEach(function (n) { tel[n] = (tel[n] || 0) + 1; }); });
      return Object.keys(tel).sort(function (a, c) { return tel[c] - tel[a]; }).slice(0, 2);
    }
    var ob = top("oefenboekje");
    if (ob.length) { ob.sort(function (a, c) { return a - c; }); return (ob.length > 1 ? "opgave " + ob[0] + " en " + ob[1] : "opgave " + ob[0]) + " uit het oefenboekje"; }
    var bk = top("boek").map(function (r) { return r.replace("opg.", "opgave"); });
    return bk.length ? bk.join(" en ") + " uit het boek" : "";
  }

  /* ---------------- einde ---------------- */
  // "Oefenboekje 9, 11 · Boek H1 §1 opg. 2 en 5" (of een verwijzing naar het hoofdstuk als er niets gekoppeld is)
  function opgaven(b) {
    var o = b.opgaven || {}, delen = [];
    if (o.oefenboekje && o.oefenboekje.length) delen.push("Oefenboekje " + o.oefenboekje.join(", "));
    if (o.boek && o.boek.length) {
      var groep = {}, volgorde = [];
      o.boek.forEach(function (r) {
        var m = r.match(/^(H\d+ §\d+) opg\. (\d+)$/); if (!m) return;
        if (!groep[m[1]]) { groep[m[1]] = []; volgorde.push(m[1]); }
        groep[m[1]].push(m[2]);
      });
      delen.push("Boek " + volgorde.map(function (k) { var l = groep[k]; return k + " opg. " + (l.length > 1 ? l.slice(0, -1).join(", ") + " en " + l[l.length - 1] : l[0]); }).join("; "));
    }
    return delen.length ? delen.join(" · ") : "Opgaven hoofdstuk " + b.hoofdstuk + " in het boek";
  }
  function einde() {
    if (!s) return overzicht();
    var nieuwNr = online() && !st.nummer;
    if (online() && st.nummer) stuurStand();
    var h = s.h, lijst = inHoofdstuk(h);
    var p = lijst.filter(function (b) { return bs(b.id).s >= 2; }).length;
    var afgemaakt = s.klaar.length === s.totaal;
    var fout = s.fout.map(function (id) { return DATA.begrippen.filter(function (b) { return b.id === id; })[0]; });
    var opg = sessieOpgaven(fout.length ? fout : lijst);
    var zin = afgemaakt ? s.direct.length + " van de " + s.totaal + " had je direct goed." :
      "Je hebt " + s.klaar.length + " van de " + s.totaal + " begrippen geoefend. " + s.direct.length + " had je direct goed.";
    if (p === lijst.length) zin += " Je hebt alle begrippen van dit hoofdstuk geleerd.";
    else {
      var half = lijst.filter(function (b) { return bs(b.id).s === 1; }).length;
      if (half) zin += " " + half + (half === 1 ? " begrip is" : " begrippen zijn") + " bijna geleerd: heb je ze op een andere dag weer direct goed, dan heb je ze geleerd.";
    }
    var door = (opg ? "Maak nu " + opg + "." : "Ga nu verder met de opgaven.");
    actie = vink = null; sluitKnop(true);
    var ids = s.fout.slice();
    s = null;
    doos.innerHTML = '<div class="bt-kaart bt-eind"><h3>' + (afgemaakt ? "Klaar" : "Gestopt") + '</h3><p class="bt-zacht">' + zin + "</p>" +
      '<div class="bt-door">' + door + "</div>" +
      (fout.length ? '<div class="bt-kopje">Nog even oefenen</div><ul class="bt-opg">' + fout.map(function (b) {
        var o = eersteOpgave(b); return "<li><span>" + esc(b.begrip) + "</span><span>" + esc(o.charAt(0).toUpperCase() + o.slice(1)) + "</span></li>"; }).join("") + "</ul>" : "") +
      (online() ? '<p class="bt-nummer" id="btEindNr">' + (nieuwNr ? "Je krijgt zo een nummer…" : "Je voortgang is bewaard onder nummer <b>" + esc(st.nummer) + "</b>.") + "</p>" : "") +
      '<button class="rm-cta bt-breed" id="btTerug">Klaar</button>' +
      (fout.length ? '<div class="bt-links midden"><button class="bt-link" id="btPdfFout">Opslaan</button></div>' : "") + "</div>";
    document.getElementById("btTerug").onclick = overzicht;
    if (fout.length) document.getElementById("btPdfFout").onclick = function () { pdfDialoog(ids); };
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
  /* ---------------- foutmelding ---------------- */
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
  function maakCode() {
    var n = 0n;
    DATA.begrippen.forEach(function (b) { var x = st.b[b.id]; n = n * 3n + BigInt(x ? Math.min(x.s || 0, 2) : 0); });
    n = n * 8n + n % 7n;
    var t = "";
    for (var i = 0; i < 16; i++) { t = TEKENS[Number(n % 32n)] + t; n = n / 32n; }
    return t.match(/.{4}/g).join("-");
  }
  function leesCode(tekst) {
    var t = String(tekst).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
    if (t.length !== 16) return null;
    var n = 0n;
    for (var i = 0; i < t.length; i++) { var k = TEKENS.indexOf(t[i]); if (k < 0) return null; n = n * 32n + BigInt(k); }
    var c = n % 8n, data = n / 8n;
    if (data % 7n !== c) return null;
    var st3 = [];
    for (var j = DATA.begrippen.length - 1; j >= 0; j--) { st3[j] = Number(data % 3n); data = data / 3n; }
    if (data !== 0n) return null;
    return st3;
  }
  function voegSamen(st3) {
    var n = 0;
    DATA.begrippen.forEach(function (b, i) {
      var nieuw = st3[i], oud = st.b[b.id] || (st.b[b.id] = { s: 0, dag: "", f: 0 });
      if (nieuw > (oud.s || 0)) { oud.s = nieuw; oud.goedDag = ""; if (!oud.dag) oud.dag = "teruggezet"; n++; }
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
      '<input class="bt-invoer bt-codeveld" id="btPlak" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" maxlength="24">' +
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
  function stuurStand() {
    if (!online() || !st.nummer) return Promise.resolve(false);
    var body = new URLSearchParams();
    body.append(VOORTGANG_GOOGLE.veld, st.nummer + "|" + MODULE + "|" + maakCode().replace(/-/g, ""));
    return fetch(VOORTGANG_GOOGLE.formulier, { method: "POST", mode: "no-cors", body: body })
      .then(function () { st.verstuurd = new Date().toISOString(); bewaar(); return true; }, function () { return false; });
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
      .then(function (r) { return r.length ? leesCode(String(r[0]).split("|")[2]) : null; });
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
      dialoog("<h3>Voortgang opgehaald</h3><p>" + (n ? n + (n === 1 ? " begrip is" : " begrippen zijn") + " bijgewerkt." : "Je had hier al dezelfde voortgang.") +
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
    doc.text("Economie 4 havo · " + moduleNr() + ": " + DATA.titel + " · " + datum, L, y); y += 9;
    doc.setTextColor(0); doc.setFontSize(10.5);
    var intro = doc.splitTextToSize("Leer deze definities: de vetgedrukte onderdelen moeten in je antwoord staan.", B);
    doc.text(intro, L, y); y += intro.length * 5 + 4;
    DATA.hoofdstukken.forEach(function (h) {
      var lijst = DATA.begrippen.filter(function (b) { return b.hoofdstuk === h.nr && ids.indexOf(b.id) >= 0; })
        .sort(function (a, b) { return bs(b.id).f - bs(a.id).f; });
      if (!lijst.length) return;
      ruimte(16);
      doc.setFont("helvetica", "bold"); doc.setFontSize(12);
      doc.text("Hoofdstuk " + h.nr + ": " + h.titel, L, y); y += 2;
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
  var gevraagd = new URLSearchParams(location.search).get("module");
  if (gevraagd) {
    var item = null;
    (window.KEUZE_DATA || []).forEach(function (n) { n.klassen.forEach(function (k) { (k.items || []).forEach(function (i) { if (i.module === gevraagd) item = i; }); }); });
    if (item) {
      document.addEventListener("DOMContentLoaded", function () {
        var v = document.getElementById("oefViewer"), t = document.getElementById("oefViewerTitel");
        if (t) t.textContent = item.titel;
        if (v) v.hidden = false;
        openModule(item.module);
      });
    }
  }
})();
