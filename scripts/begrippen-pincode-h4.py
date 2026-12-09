# Bouwt begrippen-PIN-H4.json (Pincode 4, hoofdstuk 4 Werk aan de winkel!) voor de begrippentrainer.
# Draaien vanuit de hoofdmap van de repo: python3 scripts/begrippen-pincode-h4.py
# Bron: Leerdoelen en begrippen 4 mavo (begrippenlijst) + Pincode 4 H4 (begrippen p. 129) voor paragraafindeling en opgaven.
# Voorkennisbegrippen ("Weet je het nog?" p. 110) zijn bewust weggelaten, net als bij H5 en H6.
# Waar de definitie in de begrippenlijst niet klopte of te vaag was, volgt de definitie het boek.
import json, sys, re

def E(tekst, goed, tegendeel=None):
    return {"tekst": tekst, "goed": goed, "tegendeel": tegendeel or []}

def B(par, begrip, definitie, elementen, weetje="", opg=(), nietInBoek=False):
    h, p = par.split(".")
    for e in elementen:
        assert e["tekst"] in definitie, (begrip, e["tekst"])
    return {
        "id": re.sub(r"[^a-z0-9]+", "-", begrip.lower().replace("'", "").split(" (")[0]).strip("-"),
        "hoofdstuk": int(h), "paragraaf": par, "begrip": begrip, "definitie": definitie,
        "weetje": weetje, "elementen": elementen, "nietInBoek": nietInBoek,
        "opgaven": {"oefenboekje": [], "boek": ["H%s §%s opg. %s" % (h, p, n) for n in opg]},
    }

OVERHEID = ["overheid", "staat", "regering"]
WERKLOOSHEID = ["werkloos", "zonder werk", "geen werk", "geen baan"]

begrippen = [
  # ---------------- 4.1 Sta je sterk in je werk? ----------------
  B("4.1", "Minimumloon", "Het loon dat een werknemer minstens per uur moet verdienen.",
    [E("minstens", ["minstens", "minimaal", "minimum", "laagste", "ten minste", "niet minder"]), E("per uur", ["uur"]),
     E("loon", ["loon", "verdien", "salaris", "betaald"])],
    "Het minimumloon geldt vanaf 21 jaar. Ben je jonger, dan krijg je het minimumjeugdloon.", (1, 2)),
  B("4.1", "Cao", "Collectieve arbeidsovereenkomst: afspraken per bedrijfstak over de arbeidsvoorwaarden.",
    [E("afspraken", ["afspra", "regels", "contract", "overeenkomst"]), E("per bedrijfstak", ["bedrijfstak", "sector", "branche", "alle werknemers", "alle bedrijven"]),
     E("arbeidsvoorwaarden", ["arbeidsvoorwaarde", "loon", "werktijd", "vakantie", "voorwaarden"])],
    "Een cao geldt voor alle werknemers in die bedrijfstak.", (1, 2)),
  B("4.1", "Algemene wet gelijke behandeling", "Wet die verbiedt om onderscheid te maken op basis van leeftijd, gender, afkomst, religie of seksuele geaardheid.",
    [E("verbiedt om onderscheid te maken", ["onderscheid", "discrimin", "gelijk behandel", "gelijke behandeling", "verbied", "verbod", "niet anders behandel"]),
     E("leeftijd, gender, afkomst, religie of seksuele geaardheid", ["leeftijd", "gender", "geslacht", "afkomst", "ras", "huidskleur", "religie", "geloof", "godsdienst", "geaardheid", "homo", "man of vrouw"])],
    "Een werkgever mag je bijvoorbeeld niet afwijzen omdat je een vrouw bent of een hoofddoek draagt.", (3, 4, 5, 6)),
  B("4.1", "Arbeidstijd", "Het aantal uren dat een werknemer werkt.",
    [E("aantal uren", ["uren", "uur", "tijd", "hoelang", "hoe lang"]), E("werkt", ["werk", "arbeid"])],
    "De Arbeidstijdenwet regelt hoe lang je mag werken en hoeveel pauze je krijgt.", (1, 2), True),
  B("4.1", "Arbeidsmotieven", "Redenen om te willen werken.",
    [E("Redenen", ["reden", "waarom", "motief", "motivatie"]), E("werken", ["werk", "baan"])],
    "Bijvoorbeeld: geld verdienen, sociale contacten en iets nuttigs doen.", (7, 8, 9)),
  B("4.1", "Onbetaald werk", "Werk waarvoor je geen loon krijgt, zoals vrijwilligerswerk en het huishouden.",
    [E("geen loon", ["geen loon", "niet betaald", "onbetaald", "geen geld", "gratis", "geen salaris", "zonder loon", "zonder geld", "niks voor krijgt", "niets voor krijgt"]),
     E("vrijwilligerswerk en het huishouden", ["vrijwillig", "huishoud", "mantelzorg", "oppassen", "zorgen voor"])],
    "Niet hetzelfde als zwart werk: daarvoor krijg je wel geld. Onbetaald werk telt niet mee in het nationaal inkomen.", (7, 8, 9), True),
  B("4.1", "Zwart werk", "Betaald werk waarover geen belasting wordt betaald.",
    [E("Betaald werk", ["betaald", "geld", "loon", "verdien", "werk"]),
     E("geen belasting", ["geen belasting", "zonder belasting", "belasting ontduik", "niet aan de belasting", "niet opgeven", "niet opgegeven", "niet gemeld", "zwart"])],
    "Zwart werk is verboden. Het telt niet mee in het nationaal inkomen.", (7, 8, 9), True),
  B("4.1", "Werk in de informele sector", "Werk dat niet geregistreerd is.",
    [E("niet geregistreerd", ["niet geregistreerd", "niet officieel", "niet bekend", "niet geteld", "niet gemeld", "niet ingeschreven", "niet opgeschreven", "niet in de cijfers", "niet bijgehouden"])],
    "Bijvoorbeeld zwart werk en werken in het huishouden.", (7, 8, 9), True),
  B("4.1", "Vaste baan", "Een arbeidsovereenkomst voor onbepaalde tijd, dus zonder einddatum.",
    [E("onbepaalde tijd", ["onbepaalde", "zonder einddatum", "geen einddatum", "geen eind", "altijd", "blijvend", "voor altijd"], ["bepaalde tijd", "einddatum heeft", "met einddatum"]),
     E("arbeidsovereenkomst", ["arbeidsovereenkomst", "contract", "baan", "overeenkomst"])],
    "", (10,)),
  B("4.1", "Flexibele baan", "Je werkt alleen wanneer de werkgever je nodig heeft.",
    [E("alleen wanneer de werkgever je nodig heeft", ["nodig heeft", "nodig is", "wanneer het moet", "als het druk is", "oproep", "opgeroepen", "als ze je nodig", "als er werk is", "soms"])],
    "Bijvoorbeeld een tijdelijke baan, een baan als uitzendkracht of een baan op oproepbasis.", (10,)),

  # ---------------- 4.2 Wat voor werk wil jij? ----------------
  B("4.2", "Arbeidsverdeling", "Personen of bedrijven doen het werk waarin zij gespecialiseerd zijn.",
    [E("Personen of bedrijven", ["personen", "persoon", "bedrijv", "mensen", "iedereen", "werknemers"]),
     E("gespecialiseerd", ["specialis", "goed in", "eigen taak", "taken verdel", "verdeeld", "verdelen", "eigen vak", "een deel"])],
    "Doordat iedereen zich specialiseert, wordt er meer en beter geproduceerd.", (1, 2, 3, 4)),
  B("4.2", "Primaire sector", "Het deel van de economie dat voor grondstoffen en voedsel zorgt.",
    [E("grondstoffen", ["grondstof", "natuur", "delfstof"]), E("voedsel", ["voedsel", "eten", "landbouw", "visserij", "boer"])],
    "Bijvoorbeeld landbouw, visserij en mijnbouw.", (1, 2, 3, 4)),
  B("4.2", "Secundaire sector", "Bedrijven die grondstoffen uit de primaire sector verwerken tot producten.",
    [E("grondstoffen", ["grondstof", "primaire"]), E("verwerken", ["verwerk", "maken", "industrie", "fabriek", "bewerk"])],
    "Bijvoorbeeld de auto-industrie en de bouw.", (1, 2, 3, 4)),
  B("4.2", "Tertiaire sector", "Commerciële dienstverlening.",
    [E("Commerciële", ["commerci", "winst", "verdienen", "betaal"], ["niet commerci", "niet-commerci", "geen winst"]), E("dienstverlening", ["dienst"])],
    "Bijvoorbeeld de horeca, winkels en ICT-bedrijven.", (1, 2, 3, 4)),
  B("4.2", "Quartaire sector", "Niet-commerciële dienstverlening.",
    [E("Niet-commerciële", ["niet commerci", "niet-commerci", "geen winst", "overheid", "gratis", "zonder winst"]), E("dienstverlening", ["dienst"])],
    "Bijvoorbeeld onderwijs, defensie en de politie.", (1, 2, 3, 4)),
  B("4.2", "Zelfstandige", "Iemand die met een eigen bedrijf een inkomen verdient.",
    [E("eigen bedrijf", ["eigen bedrijf", "eigen zaak", "voor zichzelf", "eigen baas", "ondernemer", "eigen onderneming"]),
     E("inkomen verdient", ["inkomen", "verdien", "geld"])],
    "Een zelfstandige is niet in loondienst. Hij is zelf verantwoordelijk voor zijn inkomen.", (5, 6, 7)),
  B("4.2", "Zzp'er", "Een zelfstandige zonder personeel.",
    [E("zelfstandige", ["zelfstandig", "eigen bedrijf", "voor zichzelf", "eigen baas", "ondernemer"]),
     E("zonder personeel", ["zonder personeel", "geen personeel", "niemand in dienst", "geen werknemers", "alleen", "in je eentje"])],
    "Een zzp'er heeft meestal een eenmanszaak.", (5, 6, 7)),
  B("4.2", "Werknemersverzekeringen", "Sociale verzekeringen voor werknemers tegen inkomensverlies bij werkloosheid, ziekte of arbeidsongeschiktheid, betaald met premies van werkgevers.",
    [E("werknemers", ["werknemer", "loondienst", "werkenden", "werken"]),
     E("inkomensverlies", ["inkomen", "geld", "uitkering", "loon", "geen inkomen", "zonder inkomen", "geen loon", "geen geld"]),
     E("werkloosheid, ziekte of arbeidsongeschiktheid", ["werkloos", "ziek", "arbeidsongeschikt", "ontslagen", "geen werk", "niet kan werken"])],
    "Bijvoorbeeld de WW en de WIA. Een zelfstandige heeft deze verzekeringen niet.", (5, 6, 7)),
  B("4.2", "Eenmanszaak", "Onderneming met één eigenaar, die zelf de leiding heeft.",
    [E("één eigenaar", ["een eigenaar", "1 eigenaar", "een persoon", "een ondernemer", "alleen", "één eigenaar", "één persoon"],
       ["meer eigenaren", "meerdere eigenaren", "twee of meer"])],
    "De eigenaar betaalt inkomstenbelasting over de winst en is ook met zijn privévermogen aansprakelijk.", (8,)),
  B("4.2", "Vennootschap onder firma (vof)", "Onderneming met twee of meer eigenaren die samen de leiding hebben.",
    [E("twee of meer eigenaren", ["twee of meer", "meer eigenaren", "meerdere eigenaren", "meer dan een", "vennoten", "meerdere personen", "samen eigenaar"], ["een eigenaar", "1 eigenaar"]),
     E("samen de leiding", ["samen", "leiding", "vennoten"])],
    "De eigenaren heten vennoten. Ze betalen inkomstenbelasting en zijn met hun privévermogen aansprakelijk.", (8,)),
  B("4.2", "Besloten vennootschap (bv)", "Onderneming met één of meer eigenaren die aandeelhouder zijn. De aandelen worden niet vrij verhandeld.",
    [E("aandeelhouder", ["aandeel", "aandelen"]),
     E("niet vrij verhandeld", ["niet vrij", "niet voor iedereen", "niet iedereen", "niet te koop", "niet op de beurs", "besloten", "niet verhandeld"], ["vrij verhandel", "op de beurs", "iedereen kan"])],
    "Een bv betaalt vennootschapsbelasting. De aandeelhouder verliest hoogstens zijn aandeel.", (9, 10)),
  B("4.2", "Naamloze vennootschap (nv)", "Onderneming met meerdere eigenaren die aandeelhouder zijn. De aandelen worden verhandeld op de effectenbeurs.",
    [E("aandeelhouder", ["aandeel", "aandelen"]),
     E("verhandeld op de effectenbeurs", ["beurs", "iedereen kan", "vrij verhandel", "vrij te koop", "voor iedereen"], ["niet op de beurs", "niet vrij", "niet voor iedereen"])],
    "Grote ondernemingen zijn vaak een nv. Een nv betaalt vennootschapsbelasting.", (9, 10)),
  B("4.2", "Dividend", "Het deel van de winst dat een bv of nv uitkeert aan de aandeelhouders.",
    [E("deel van de winst", ["winst"]), E("aandeelhouders", ["aandeel"])],
    "Niet alle winst wordt uitgekeerd: een deel kan het bedrijf investeren of gebruiken om schulden af te lossen.", (9, 10)),
  B("4.2", "Stichting", "Instelling die opgericht is om een maatschappelijk of ideëel doel te realiseren en die niet op winst gericht is.",
    [E("maatschappelijk of ideëel doel", ["doel", "goede doel", "maatschappelijk", "ideeel", "helpen"]),
     E("niet op winst gericht", ["niet op winst", "geen winst", "niet voor de winst", "zonder winst", "winst is geen doel", "winst niet het doel"])],
    "Een stichting heeft een bestuur en kan donaties of subsidie krijgen. Winst mag alleen gebruikt worden voor het doel.", (11,)),

  # ---------------- 4.3 Kun je aan het werk? ----------------
  B("4.3", "Loon", "De prijs van arbeid: de beloning voor het werk dat je doet.",
    [E("prijs van arbeid", ["prijs", "beloning", "betaling", "geld", "vergoeding"]), E("arbeid", ["arbeid", "werk"])],
    "Op een krappe arbeidsmarkt stijgen de lonen.", (1, 2)),
  B("4.3", "Arbeidsmarkt", "Het geheel van vraag naar arbeid en aanbod van arbeid.",
    [E("vraag naar arbeid", ["vraag"]), E("aanbod van arbeid", ["aanbod"])],
    "De vraag komt van werkgevers, het aanbod komt van werkenden en werkzoekenden.", (1, 2)),
  B("4.3", "Aanbod van arbeid", "Alle mensen die een baan hebben of een baan zoeken.",
    [E("een baan hebben", ["baan hebben", "werken", "werkenden", "baan heeft", "beroepsbevolking"]), E("een baan zoeken", ["zoek", "werkloos", "werkzoekend", "beroepsbevolking"])],
    "Het aanbod van arbeid is de beroepsbevolking. Het komt van werkenden en werkzoekenden.", (1, 2)),
  B("4.3", "Vraag naar arbeid", "Alle vervulde en onvervulde banen in een land.",
    [E("vervulde", ["vervuld", "bezet", "banen", "arbeidsplaats", "werkgevers"]), E("onvervulde", ["onvervuld", "vacature", "open", "niet vervuld"])],
    "De vraag naar arbeid komt van werkgevers. Een ander woord is werkgelegenheid.", (1, 2)),
  B("4.3", "Werkgelegenheid", "Alle arbeidsplaatsen bij bedrijven en de overheid, bezet of niet bezet.",
    [E("arbeidsplaatsen", ["arbeidsplaats", "banen", "plekken", "vacature", "werkplek"]), E("bedrijven en de overheid", ["bedrijv", "overheid", "werkgever", "land"])],
    "Werkgelegenheid is hetzelfde als de vraag naar arbeid. Je kunt het meten in personen of in arbeidsjaren.", (1, 2)),
  B("4.3", "Arbeidsjaar", "Eén volledige baan van één werknemer gedurende een jaar.",
    [E("volledige baan", ["volledige", "voltijd", "fulltime", "hele baan", "1 fte", "een fte"]), E("een jaar", ["jaar"])],
    "Wordt ook fte genoemd. Twee mensen die elk halve dagen werken, samen een jaar lang, zijn samen één arbeidsjaar.", (1, 2), True),
  B("4.3", "Werkzoekenden", "Mensen die op zoek zijn naar een baan.",
    [E("op zoek zijn naar een baan", ["zoek", "willen werken", "baan willen", "solliciteren"])],
    "Werklozen horen bij de werkzoekenden. Ze horen bij het aanbod van arbeid.", (1, 2), True),
  B("4.3", "Krappe arbeidsmarkt", "De vraag naar arbeid is groter dan het aanbod van arbeid.",
    [E("vraag naar arbeid is groter dan het aanbod", ["vraag groter", "vraag naar arbeid groter", "vraag is groter", "meer vraag", "aanbod kleiner", "aanbod lager", "minder aanbod",
       "meer vacatures", "meer banen dan", "te weinig personeel", "te weinig werknemers", "weinig werklozen", "tekort aan personeel", "tekort aan werknemers"],
       ["aanbod groter", "aanbod is groter", "vraag kleiner", "meer aanbod", "minder vraag", "te weinig banen", "te weinig werk", "veel werklozen"])],
    "Lonen stijgen, en werkgevers moeten soms mensen aannemen die minder geschikt zijn.", (3, 4, 5, 6)),
  B("4.3", "Ruime arbeidsmarkt", "Het aanbod van arbeid is groter dan de vraag naar arbeid.",
    [E("aanbod van arbeid is groter dan de vraag", ["aanbod groter", "aanbod is groter", "aanbod van arbeid groter", "meer aanbod", "vraag kleiner", "vraag lager", "minder vraag",
       "te weinig banen", "te weinig werk", "meer mensen dan banen", "veel werklozen", "weinig vacatures"],
       ["vraag groter", "vraag is groter", "meer vraag", "aanbod kleiner", "minder aanbod", "te weinig personeel", "veel vacatures", "weinig werklozen"])],
    "Lonen dalen, en werkgevers kunnen kiezen uit veel goed geschikte mensen.", (3, 4, 5, 6), True),
  B("4.3", "Werkloosheid", "Het aanbod van arbeid is groter dan de vraag: er zijn mensen die willen werken, maar geen baan hebben.",
    [E("aanbod van arbeid is groter dan de vraag", ["aanbod groter", "aanbod is groter", "meer aanbod", "vraag kleiner", "minder vraag", "te weinig banen", "te weinig werk",
       "willen werken", "geen baan", "geen werk", "zonder werk", "baan zoeken", "zoeken werk", "werk zoeken"],
       ["vraag groter", "meer vraag", "te weinig personeel"])],
    "Werkloos ben je als je geen betaald werk hebt, ernaar zoekt en direct kunt beginnen.", (7, 8)),
  B("4.3", "Geregistreerd werkloos", "Je bent werkloos en ingeschreven bij het UWV.",
    [E("werkloos", WERKLOOSHEID + ["werkzoekend", "zoekt werk", "zoek werk"]),
     E("ingeschreven bij het UWV", ["ingeschreven", "inschrijven", "geregistreerd", "uwv", "aangemeld", "staat bij"], ["niet ingeschreven", "niet geregistreerd", "niet bij het uwv", "niet aangemeld"])],
    "Alleen geregistreerde werklozen tellen mee in de werkloosheidscijfers van het UWV.", (7, 8)),
  B("4.3", "Verborgen werkloos", "Je bent werkloos maar niet ingeschreven bij het UWV.",
    [E("werkloos", WERKLOOSHEID + ["werkzoekend", "geen werk voor"]),
     E("niet ingeschreven bij het UWV", ["niet ingeschreven", "niet geregistreerd", "niet bij het uwv", "niet aangemeld", "niet bekend", "staat niet"])],
    "Verborgen werklozen tellen niet mee in de werkloosheidscijfers.", (7, 8)),

  # ---------------- 4.4 Werk voor iedereen? ----------------
  B("4.4", "Conjuncturele werkloosheid", "Werkloosheid door minder vraag naar goederen en diensten, omdat er minder wordt besteed.",
    [E("minder vraag naar goederen en diensten", ["minder vraag", "minder gekocht", "minder kopen", "minder consumptie", "minder consumeren", "minder geconsumeerd", "minder verkoop", "minder verkocht", "minder produc", "vraag daalt", "vraag naar producten", "slecht met de economie", "laagconjunctuur", "crisis", "recessie"]),
     E("minder wordt besteed", ["besteed", "bested", "uitgeven", "uitgegeven", "kopen", "gekocht", "consum", "economie"])],
    "Oplossing: de bestedingen stimuleren, bijvoorbeeld door minder loonheffing.", (4, 5)),
  B("4.4", "Structurele werkloosheid", "Werkloosheid doordat vraag naar en aanbod van arbeid niet op elkaar aansluiten.",
    [E("niet op elkaar aansluiten", ["niet aansl", "sluit niet", "sluiten niet", "past niet", "passen niet", "niet past", "niet passen", "verkeerde opleiding", "andere opleiding", "niet de goede", "niet geschikt", "mismatch", "kennis", "vaardigheden"]),
     E("vraag naar en aanbod van arbeid", ["vraag", "aanbod", "banen", "werklozen", "werkgevers", "werkzoekenden"])],
    "Bijvoorbeeld door robots of nieuwe technieken. Oplossing: scholing en omscholing.", (6, 7, 8, 9, 10)),
  B("4.4", "Frictiewerkloosheid", "Kortdurende werkloosheid doordat het tijd kost om een (nieuwe) baan te vinden.",
    [E("Kortdurende", ["kort", "even", "tijdelijk"]), E("tijd kost om een (nieuwe) baan te vinden", ["tijd", "tussen", "nieuwe baan", "zoeken", "na je opleiding", "na school", "wisselen", "andere baan"])],
    "Bijvoorbeeld na je opleiding, of als je van baan wisselt.", (11, 12, 13)),
  B("4.4", "Seizoenwerkloosheid", "Werkloosheid doordat sommig werk alleen in een bepaald seizoen gedaan kan worden.",
    [E("bepaald seizoen", ["seizoen", "zomer", "winter", "deel van het jaar", "periode", "jaargetijde"])],
    "Bijvoorbeeld in de bouw, de landbouw of de toeristensector.", (11, 12, 13)),
  B("4.4", "Regionale werkloosheid", "Werkloosheid die in een bepaald gebied hoger is dan gemiddeld in het land.",
    [E("bepaald gebied", ["gebied", "regio", "streek", "provincie", "plaats", "deel van het land", "plek"]), E("hoger is dan gemiddeld", ["hoger", "meer", "groter", "gemiddeld"])],
    "", (11, 12, 13)),
  B("4.4", "Loonkosten per eenheid product", "De loonkosten die een bedrijf maakt om één product te maken.",
    [E("loonkosten", ["loonkosten", "loon", "kosten"]), E("één product", ["een product", "1 product", "per product", "elk product", "één product", "eenheid"])],
    "Loonkosten per eenheid product = totale loonkosten ÷ productie. Ze dalen als de arbeidsproductiviteit stijgt.", (6, 7, 8, 9, 10), True),
  B("4.4", "Loonmatiging", "Afspraak om de lonen minder hard te laten stijgen dan zou kunnen.",
    [E("Afspraak", ["afspra", "besluit", "afgesproken", "bewust", "akkoord"]), E("lonen minder hard te laten stijgen", ["minder stijg", "minder hard", "minder snel", "niet te veel stijg", "niet te hard", "lager houden", "laag houden", "minder omhoog", "matig", "beperkt stijg"])],
    "Voordeel: de loonkosten blijven laag, dat is goed voor de werkgelegenheid. Nadeel: de koopkracht blijft achter.", (4, 5), True),
  B("4.4", "Loonkostensubsidie", "Een bijdrage van de overheid aan de werkgever in de loonkosten van een werknemer.",
    [E("bijdrage van de overheid", ["overheid", "subsidie", "staat", "gemeente"]), E("aan de werkgever", ["werkgever", "bedrijf"]), E("loonkosten", ["loon", "salaris"])],
    "Zo krijgen mensen met weinig kans op werk makkelijker een baan.", (6, 7, 8, 9, 10), True),
  B("4.4", "Kapitaalintensief", "Bij het produceren worden vooral veel kapitaalgoederen gebruikt, zoals machines.",
    [E("kapitaalgoederen", ["kapitaalgoed", "machine", "robot", "computer", "apparat", "kapitaal"], ["veel arbeid", "veel mensen", "veel personeel"])],
    "Het omgekeerde is arbeidsintensief.", (6, 7, 8, 9, 10), True),
  B("4.4", "Arbeidsintensief", "Bij het produceren wordt vooral veel arbeid ingezet.",
    [E("arbeid ingezet", ["arbeid", "mensen", "personeel", "werknemers", "handwerk", "met de hand"], ["veel machines", "veel kapitaal", "robots"])],
    "Het omgekeerde is kapitaalintensief.", (6, 7, 8, 9, 10), True),
]
for i, b in enumerate(begrippen):
    b["volgorde"] = i + 1
ids = [b["id"] for b in begrippen]
assert len(ids) == len(set(ids)), "dubbele id"

# Sleepopdracht: overzicht van de ondernemingsvormen, na §4.2 (naar de tabel in de les-PowerPoint 4.2, gecontroleerd met p. 118-119)
tabellen = [{
  "id": "ondernemingsvormen", "na_hoofdstuk": 4, "na_paragraaf": "4.2",
  "titel": "Overzicht ondernemingsvormen",
  "kort": "Sleep de kenmerken naar de juiste ondernemingsvorm.", "rijkop": "Ondernemingsvorm",
  "uitleg": "Sleep elk kenmerk naar de juiste ondernemingsvorm. Je kunt ook op een kenmerk klikken en daarna op een vakje.",
  "kolommen": ["Eigendom", "Leiding", "Privé aansprakelijk?", "Winst", "Belasting over de winst"],
  "rijen": [
    {"kop": "Eenmanszaak", "cellen": ["Eén eigenaar", "De eigenaar zelf", "Ja, ook met privévermogen", "Inkomen voor de eigenaar", "Inkomstenbelasting"]},
    {"kop": "Vof", "cellen": ["Twee of meer vennoten", "De vennoten samen", "Ja, ook met privévermogen", "Verdeeld onder de vennoten", "Inkomstenbelasting"]},
    {"kop": "Bv", "cellen": ["Aandeelhouders, aandelen niet vrij te koop", "Directie, vaak de eigenaar zelf", "Nee, hoogstens je aandeel kwijt", "Deels dividend voor de aandeelhouders", "Vennootschapsbelasting"]},
    {"kop": "Nv", "cellen": ["Aandeelhouders, aandelen op de beurs", "Gekozen directie", "Nee, hoogstens je aandeel kwijt", "Deels dividend voor de aandeelhouders", "Vennootschapsbelasting"]},
    {"kop": "Stichting", "cellen": ["Geen eigenaren", "Bestuur", "Nee, de stichting zelf", "Alleen voor het doel van de stichting", "Geen, tenzij de stichting een onderneming heeft"]},
  ],
}]

data = {
  "module": "PIN-H4",
  "titel": "Werk aan de winkel!",
  "label": "Hoofdstuk 4",
  "klas": "4 mavo",
  "typfouten": "ruim",
  "hoofdstukken": [
    {"nr": 4, "titel": "Werk aan de winkel!", "paragrafen": [
      {"nr": "4.1", "titel": "Sta je sterk in je werk?"}, {"nr": "4.2", "titel": "Wat voor werk wil jij?"},
      {"nr": "4.3", "titel": "Kun je aan het werk?"}, {"nr": "4.4", "titel": "Werk voor iedereen?"}]},
  ],
  "nietInBoekTekst": "Staat niet als begrip in je boek: wel kennen voor SE en examen",
  "begrippen": begrippen,
  "tabellen": tabellen,
}
out = sys.argv[1] if len(sys.argv) > 1 else "begrippen-PIN-H4.json"
json.dump(data, open(out, "w"), ensure_ascii=False, indent=1)
from collections import Counter
print(out, len(begrippen), "begrippen", dict(Counter(b["paragraaf"] for b in begrippen)))
