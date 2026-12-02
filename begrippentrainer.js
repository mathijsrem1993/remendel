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
  // (zie docs/foutmeldingen.md). Zolang url leeg is, staat "Klopt er iets niet?" niet in beeld.
  var MELD_FORMULIER = {
    url: "",                                          // ".../forms/d/e/1FAIpQL.../viewform"
    velden: { module: "", begrip: "", melding: "" }   // bijv. "entry.123456789"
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
  function heeftElement(tekst, e) {
    var t = norm(tekst); if (!t) return false;
    return [e.tekst].concat(e.goed || []).some(function (a) { return vind(t, a); });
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
    var klaar = function (data) { DATA = data; st = laad(); overzicht(); };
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
      var knop = '<button class="rm-cta" data-h="' + h.nr + '">Oefenen <span class="rm-arrow" aria-hidden="true">→</span></button>';
      return '<div class="bt-hfst"><div class="bt-hfst-tekst"><div class="bt-hfst-naam">Hoofdstuk ' + h.nr + ' <span>' + esc(h.titel) + '</span></div>' +
        '<div class="bt-balk dun"><b style="width:' + Math.round(p / lijst.length * 100) + '%"></b></div>' +
        '<div class="bt-zacht klein">' + p + " van " + lijst.length + " geleerd</div></div>" + knop + "</div>";
    }).join("");
    doos.innerHTML =
      '<p class="bt-zacht bt-stap1">Begrippen kennen is stap 1. In de toets gebruik je ze in een nieuwe situatie.</p>' +
      '<div class="bt-hfsten">' + rijen + "</div>" +
      '<div class="bt-links"><button class="bt-link" id="btUitlegKnop">Hoe werkt het?</button><button class="bt-link" id="btPdfKnop">Pdf</button><button class="bt-link" id="btMeeKnop">Voortgang meenemen</button></div>' +
      '<div class="bt-uitleg" id="btUitleg" hidden>' +
      "<p><b>Zo werkt het.</b> Je ziet een begrip. Zeg de definitie in je hoofd of hardop en klik op Toon definitie. Vink daarna de stukken aan die je echt had.</p>" +
      "<p><b>Soms moet je typen.</b> Bij een typvraag kijkt de trainer zelf welke stukken in jouw antwoord staan.</p>" +
      "<p><b>Iets gemist?</b> Dan schrijf je de definitie over: je leest hem, hij verdwijnt en je typt hem uit je hoofd. Daarna komt het begrip later nog een keer terug.</p>" +
      "<p><b>Geleerd.</b> Je oefent steeds alle begrippen van het hoofdstuk. Heb je een begrip op twee verschillende dagen direct goed, dan heb je het geleerd. Daarna komt het belangrijkste: het begrip gebruiken in de opgaven.</p>" +
      "<p><b>Pdf.</b> Hierin staan alle begrippen die je al hebt geoefend maar nog niet hebt geleerd, met de opgaven erbij.</p>" +
      "<p><b>Sneltoetsen.</b> Spatie: definitie tonen. 1 t/m 4: stukken aanvinken. Enter: verder.</p>" +
      "<p><b>Ander apparaat?</b> Je voortgang staat alleen in deze browser. Met Voortgang meenemen krijg je een code. Bewaar die (bijvoorbeeld in je mail of OneDrive) en zet hem terug op een andere computer.</p>" +
      "<p><b>Klopt er iets niet?</b> Staat er een fout in een definitie, of keurt de trainer een goed antwoord af? Klik dan bij dat begrip op Klopt er iets niet?</p>" +
      '<p><button class="bt-link" id="btWisKnop">Voortgang wissen</button></p></div>';
    doos.querySelectorAll("[data-h]").forEach(function (k) { k.onclick = function () { startSessie(+k.dataset.h); }; });
    document.getElementById("btUitlegKnop").onclick = function () { var u = document.getElementById("btUitleg"); u.hidden = !u.hidden; };
    document.getElementById("btPdfKnop").onclick = function () { pdfDialoog(null); };
    document.getElementById("btMeeKnop").onclick = meenemenDialoog;
    document.getElementById("btWisKnop").onclick = function () {
      dialoog("<h3>Voortgang wissen?</h3><p>Al je voortgang voor " + esc(moduleNr()) + " wordt gewist. Dit kun je niet terugdraaien.</p>",
        [["Annuleren", "bt-licht", null], ["Wissen", "bt-terra", function () { var naam = st.naam; st = { v: 3, b: {}, steek: {}, naam: naam }; bewaar(); overzicht(); }]]);
    };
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
      (nogTerug ? " · nog " + nogTerug + (nogTerug === 1 ? " herhaling" : " herhalingen") : "") + "</span></div>";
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
      '<p class="bt-vraag">' + (auto ? "Dit stond in jouw antwoord:" : "Vink aan wat je echt had.") + "</p>" +
      '<div class="bt-lijst">' + b.elementen.map(function (e, i) {
        return '<button class="bt-el' + (aan[i] ? " aan" : "") + (auto && !aan[i] ? " mist" : "") + '" data-i="' + i + '"' + (auto ? " disabled" : "") + '><span class="bt-vk"></span><span>' +
          esc(label(e)) + "</span>" + (auto && !aan[i] ? '<span class="bt-nr">mist</span>' : "") + "</button>";
      }).join("") + "</div>" +
      knop("Klaar", "btVerder"));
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
    var kop = !eerste ? "Nu zit hij erin" : nieuw ? "Geleerd!" : "Goed";
    var sub = !eerste ? "Een volgende keer komt hij terug." : wasParaat ? "Je kent hem nog. Mooi." :
      nieuw ? "Kun je hem ook gebruiken? Probeer " + eersteOpgave(b) + "." : "Nog één keer goed op een andere dag en je hebt hem geleerd.";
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
      '<div class="bt-melding" id="btMelding"></div>' + knop("Klaar", "btVerder", "bt-terra"), "os");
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
        (nogEens ? "Straks komt hij nog een keer langs." : "Dit begrip is lastig. Je vindt het straks onder Nog even oefenen, met een opgave erbij.") + "</p>" + knop("Volgende", "btVerder"));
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
    var h = s.h, lijst = inHoofdstuk(h);
    var p = lijst.filter(function (b) { return bs(b.id).s >= 2; }).length;
    var afgemaakt = s.klaar.length === s.totaal;
    var fout = s.fout.map(function (id) { return DATA.begrippen.filter(function (b) { return b.id === id; })[0]; });
    var opg = sessieOpgaven(fout.length ? fout : lijst);
    var zin = afgemaakt ? s.direct.length + " van de " + s.totaal + " had je direct goed." :
      "Je hebt " + s.klaar.length + " van de " + s.totaal + " begrippen geoefend. " + s.direct.length + " had je direct goed.";
    if (p === lijst.length) zin += " Je hebt alle begrippen van dit hoofdstuk geleerd.";
    var door = (opg ? "Maak nu " + opg + "." : "Ga nu verder met de opgaven.") + " Onderstreep in je antwoord de begrippen die je gebruikt.";
    actie = vink = null; sluitKnop(true);
    var ids = s.fout.slice();
    s = null;
    doos.innerHTML = '<div class="bt-kaart bt-eind"><h3>' + (afgemaakt ? "Klaar" : "Gestopt") + '</h3><p class="bt-zacht">' + zin + "</p>" +
      '<div class="bt-door">' + door + "</div>" +
      (fout.length ? '<div class="bt-kopje">Nog even oefenen</div><ul class="bt-opg">' + fout.map(function (b) {
        var o = eersteOpgave(b); return "<li><span>" + esc(b.begrip) + "</span><span>" + esc(o.charAt(0).toUpperCase() + o.slice(1)) + "</span></li>"; }).join("") + "</ul>" : "") +
      '<button class="rm-cta bt-breed" id="btTerug">Klaar</button>' +
      (fout.length ? '<div class="bt-links midden"><button class="bt-link" id="btPdfFout">Pdf van deze begrippen</button></div>' : "") + "</div>";
    document.getElementById("btTerug").onclick = overzicht;
    if (fout.length) document.getElementById("btPdfFout").onclick = function () { pdfDialoog(ids); };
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
  // De code bevat per begrip [s, goedDag, dag, f]. Bij terugzetten wint per begrip de verste stand,
  // zodat oefenen op twee apparaten elkaar niet uitwist.
  function maakCode() {
    var b = {};
    Object.keys(st.b).forEach(function (id) { var x = st.b[id]; if (x.dag || x.s) b[id] = [x.s || 0, x.goedDag || "", x.dag || "", x.f || 0]; });
    return "RM1." + btoa(unescape(encodeURIComponent(JSON.stringify({ m: MODULE, b: b })))).replace(/=+$/, "");
  }
  function leesCode(tekst) {
    var m = String(tekst).replace(/\s+/g, "").match(/RM1\.([A-Za-z0-9+\/]+)/);
    if (!m) return null;
    var b64 = m[1]; while (b64.length % 4) b64 += "=";
    try { var d = JSON.parse(decodeURIComponent(escape(atob(b64)))); return d && d.b ? d : null; } catch (e) { return null; }
  }
  function voegSamen(d) {
    var n = 0;
    Object.keys(d.b).forEach(function (id) {
      var v = d.b[id], nieuw = { s: v[0], goedDag: v[1], dag: v[2], f: v[3] }, oud = st.b[id];
      if (!oud || nieuw.s > oud.s || (nieuw.s === oud.s && (nieuw.dag || "") > (oud.dag || ""))) {
        if (oud) nieuw.f = Math.max(nieuw.f, oud.f || 0);
        st.b[id] = nieuw; n++;
      } else if (nieuw.f > (oud.f || 0)) oud.f = nieuw.f;
    });
    bewaar(); return n;
  }
  function meenemenDialoog() {
    var code = maakCode();
    dialoog("<h3>Voortgang meenemen</h3>" +
      "<p><b>Bewaren.</b> Kopieer deze code en zet hem in je mail, OneDrive of notities.</p>" +
      '<textarea class="bt-invoer bt-code" id="btCode" readonly>' + esc(code) + "</textarea>" +
      '<div class="bt-rij"><button class="rm-cta bt-licht" id="btKopieer">Kopieer code</button><button class="rm-cta bt-licht" id="btBestand">Download als bestand</button></div>' +
      '<p class="bt-tweede"><b>Terugzetten.</b> Plak hier een code die je eerder hebt bewaard, of kies het bestand.</p>' +
      '<textarea class="bt-invoer bt-code" id="btPlak" placeholder="Plak je code hier"></textarea>' +
      '<div class="bt-rij"><label class="rm-cta bt-licht bt-kies">Kies bestand<input type="file" id="btKiesBestand" accept=".txt,text/plain" hidden></label></div>' +
      '<div class="bt-melding" id="btMeeMelding"></div>',
      [["Sluiten", "bt-licht", null], ["Zet terug", "", function () {
        var tekst = document.getElementById("btPlak").value, m = document.getElementById("btMeeMelding");
        var d = leesCode(tekst);
        if (!d) { m.textContent = tekst.trim() ? "Deze code klopt niet. Kopieer hem nog een keer helemaal." : "Plak eerst een code of kies een bestand."; return false; }
        if (d.m !== MODULE) { m.textContent = "Deze code hoort bij een andere module."; return false; }
        var n = voegSamen(d);
        overzicht();
        setTimeout(function () {
          dialoog("<h3>Voortgang teruggezet</h3><p>" + (n ? n + (n === 1 ? " begrip is" : " begrippen zijn") + " bijgewerkt." : "Je voortgang hier was al net zo ver.") + "</p>", [["Klaar", "", null]]);
        }, 0);
      }]]);
    var c = document.getElementById("btCode");
    c.onclick = function () { c.select(); };
    document.getElementById("btKopieer").onclick = function () {
      var knop = document.getElementById("btKopieer"), klaar = function () { knop.textContent = "Gekopieerd"; };
      c.select();
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(klaar, function () { document.execCommand("copy"); klaar(); });
      else { document.execCommand("copy"); klaar(); }
    };
    document.getElementById("btBestand").onclick = function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
      a.download = "begrippentrainer-" + MODULE.toLowerCase() + "-voortgang.txt";
      document.body.appendChild(a); a.click(); a.remove();
    };
    document.getElementById("btKiesBestand").onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var lz = new FileReader(); lz.onload = function () { document.getElementById("btPlak").value = lz.result; }; lz.readAsText(f);
    };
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
    dialoog("<h3>Pdf maken</h3><p>" + (vast ? "De begrippen die je deze keer nog niet goed had, met de opgaven waarin ze terugkomen." :
      "Alle begrippen die je al geoefend hebt en nog niet hebt geleerd, met de opgaven waarin ze terugkomen.") + "</p>" +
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
    var intro = doc.splitTextToSize("Deze begrippen ken je nog niet goed genoeg. Leer de definitie en let vooral op de vetgedrukte stukken: die moeten in je antwoord terugkomen. Maak daarna de opgaven die bij het begrip staan.", B);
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
