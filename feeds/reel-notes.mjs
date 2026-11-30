// „Poznámky“ pro Červený pomeranč – formát jako iPhone poznámka (titulek, body s emoji, podpis).
// Stálé tipy se točí po dnech; datová poznámka se skládá z aktuálních nabídek v reels.mjs.
// <b> = tučně, <u> = podtržené klíčové slovo, !!! se obarví červeně.
export const TIPS = [
  { t: 'Kdy koupit zájezd nejlevněji? 🤫', i: [
    ['📅', '<b>Největší first minute slevy bývají do konce ledna.</b> Pak postupně <u>mizí</u>.'],
    ['⏰', '<b>Last minute vyhrává, když nejsi vybíravý.</b> Termín i hotel bereš, co <u>zbylo</u>.'],
    ['🏫', '<b>Prázdniny a svátky jsou o tisíce dražší.</b> Týden před nimi bývá výrazně <u>levnější</u>.'],
    ['✈️', '<b>Zkus odlet z Vídně nebo Katovic.</b> Někdy ušetříš víc, než stojí <u>cesta na letiště</u>.'],
    ['🔁', '<b>Ceny se mění i několikrát za den.</b> Kdo hlídá, <u>ušetří</u>!!!'],
    ['🧒', '<b>Dítě zdarma neznamená úplně zadarmo.</b> Letenku a poplatky většinou <u>platíš</u>.'],
    ['📉', '<b>Stejný hotel, jiný den odletu, jiná cena.</b> Posuň termín o pár dní a <u>porovnej</u>.'],
  ], tags: '#dovolena #firstminute #lastminute #zajezd #cestovani' },
  { t: 'Co ti cestovka v katalogu nenapíše 🤐', i: [
    ['🌊', '<b>„Výhled na moře“ může být boční.</b> Z balkonu zahlédneš <u>kousek modré</u>.'],
    ['🍹', '<b>All inclusive má otevírací dobu.</b> Bar často zavírá kolem půlnoci a dovážený alkohol se <u>platí zvlášť</u>.'],
    ['🚌', '<b>Transfer z letiště může trvat dvě hodiny.</b> Mrkni na mapu, ne na <u>fotky</u>.'],
    ['🏖️', '<b>„Přímo u pláže“ občas znamená přes silnici.</b> Ověř si to na <u>mapě</u>.'],
    ['⭐', '<b>Hvězdičky nejsou všude stejné.</b> Turecké 5★ a řecké 5★ jsou dva <u>různé světy</u>.'],
    ['💬', '<b>Hodnocení z deseti recenzí nic neznamená.</b> Věř až číslům ze <u>stovek</u> recenzí.'],
    ['📸', '<b>Bazén na fotkách je vždycky prázdný.</b> Lehátka ráno v sedm už mají <u>ručníky</u>!!!'],
  ], tags: '#dovolena #cestovka #zajezd #allinclusive #cestovani' },
  { t: 'Kam v zimě za teplem? ☀️', i: [
    ['🇪🇬', '<b>Egypt – kolem 22 °C, let 4,5 h.</b> Nejlevnější <u>zimní teplo</u>.'],
    ['🇮🇨', '<b>Kanáry – kolem 21 °C, let 5 h.</b> Věčné jaro, moře je ale <u>chladnější</u>.'],
    ['🇦🇪', '<b>Dubaj – kolem 24 °C, let 6 h.</b> Pláž pod <u>mrakodrapy</u>.'],
    ['🇴🇲', '<b>Omán – kolem 25 °C, let 6,5 h.</b> Arábie bez <u>davů</u>.'],
    ['🇨🇻', '<b>Kapverdy – kolem 25 °C, let 6,5 h.</b> Exotika skoro bez <u>časového posunu</u>.'],
    ['🇹🇭', '<b>Thajsko – přes 30 °C, let 11 h.</b> Nejlepší sezóna je <u>právě teď</u>.'],
    ['🇹🇿', '<b>Zanzibar – přes 30 °C, let 8,5 h.</b> Bílý písek a <u>tyrkysová voda</u>.'],
    ['🇲🇻', '<b>Maledivy – kolem 30 °C, let 10 h.</b> Drahé, ale v zimě <u>nejjistější</u>!!!'],
  ], tags: '#dovolena #zima #egypt #dubaj #thajsko #kanary #cestovani' },
  { t: 'Egypt poprvé? Tohle ti nikdo neřekne 🐪', i: [
    ['💵', '<b>Vízum se většinou platí až na letišti.</b> Měj u sebe <u>hotové dolary</u>.'],
    ['🪸', '<b>Nejhezčí korály jsou v Marsa Alam.</b> Hurghada je rušnější, ale <u>levnější</u>.'],
    ['💧', '<b>Vodu z kohoutku nepij.</b> Zuby si čisti <u>balenou</u>.'],
    ['🌬️', '<b>V zimě večer fouká.</b> Vezmi si <u>mikinu</u>, i když je přes den 23 °C.'],
    ['💸', '<b>Spropitné se čeká skoro všude.</b> Drobné měj <u>připravené</u>.'],
    ['🩴', '<b>Boty do vody s sebou.</b> Korály a ježci <u>neodpouští</u>!!!'],
    ['🧴', '<b>Opalovací krém kup doma.</b> Na místě je o hodně <u>dražší</u>.'],
  ], tags: '#egypt #hurghada #marsaalam #dovolena #zajezd #cestovani' },
  { t: 'Jak poznat dobrý hotel za 5 minut 🔍', i: [
    ['🗺️', '<b>Otevři mapu, ne fotky.</b> Kde je pláž, silnice a <u>letiště</u>.'],
    ['📅', '<b>Čti recenze z posledního roku.</b> Starší už často <u>neplatí</u>.'],
    ['👨‍👩‍👧', '<b>Hledej recenze lidí, jako jsi ty.</b> Rodiny řeší něco jiného než <u>páry</u>.'],
    ['🍽️', '<b>Fotky jídla od hostů neklamou.</b> Ty od hotelu <u>ano</u>.'],
    ['🏗️', '<b>Vyhledej v recenzích slovo „renovace“.</b> Ušetříš si <u>zklamání</u>.'],
    ['🔊', '<b>A pak slovo „hluk“.</b> Diskotéka pod oknem ti dovolenou <u>nezachrání</u>!!!'],
  ], tags: '#dovolena #hotel #recenze #zajezd #cestovani' },
  { t: 'Last minute, nebo first minute? 🤔', i: [
    ['⏳', '<b>First minute je jistota hotelu a termínu.</b> Hodí se pro <u>rodiny s dětmi</u> a prázdniny.'],
    ['🎲', '<b>Last minute je cena, ale bereš, co zbylo.</b> Hodí se pro <u>páry a flexibilní</u>.'],
    ['📈', '<b>Prázdninové termíny na poslední chvíli často nezlevní.</b> Spíš <u>podraží</u>.'],
    ['📉', '<b>Mimo sezónu last minute funguje nejlíp.</b> Hlavně <u>Egypt a Turecko</u>.'],
    ['🛡️', '<b>U first minute čti storno podmínky.</b> Někde jde termín <u>změnit</u> zadarmo.'],
    ['💡', '<b>Nejvíc ušetříš, když hlídáš konkrétní hotel.</b> Ceny se hýbou i o <u>tisíce</u>!!!'],
  ], tags: '#lastminute #firstminute #dovolena #zajezd #cestovani' },
  { t: 'Kufr na týden u moře. Co opravdu potřebuješ 🧳', i: [
    ['🪪', '<b>Pas platný ještě půl roku po návratu.</b> Egypt, Dubaj nebo Thajsko tě <u>bez toho</u> nepustí.'],
    ['🔌', '<b>Adaptér do zásuvky.</b> Na Kypru, na Maltě a v Dubaji jsou <u>jiné zásuvky</u>.'],
    ['💊', '<b>Lékárnička na první dny.</b> Na místě se shání <u>draho</u>.'],
    ['📱', '<b>Fotka pasu v telefonu.</b> Kdyby se <u>ztratil</u>.'],
    ['🧴', '<b>Tekutiny v příručním do 100 ml.</b> Jinak je na letišti <u>vyhodí</u>!!!'],
    ['👕', '<b>Polovinu oblečení nech doma.</b> U moře stejně chodíš v <u>plavkách</u>.'],
  ], tags: '#dovolena #kufr #cestovani #zajezd #tipy' },
  { t: 'Tohle dělají lidi, co jezdí k moři levně 💸', i: [
    ['🔔', '<b>Hlídají cenu konkrétního hotelu.</b> Ne celé <u>katalogy</u>.'],
    ['📆', '<b>Jsou flexibilní o pár dní.</b> Jiný den odletu bývá <u>levnější</u>.'],
    ['🏨', '<b>Berou 4★ s výborným hodnocením místo průměrné 5★.</b> Rozdíl poznáš jen <u>v ceně</u>.'],
    ['🍽️', '<b>Polopenze tam, kde se dá levně najíst venku.</b> All inclusive tam, kde <u>ne</u>.'],
    ['✈️', '<b>Porovnávají letiště.</b> Praha, Brno, Ostrava, <u>Vídeň</u>.'],
    ['🍊', '<b>Mají Pomeranč na ploše.</b> Ceny za ně hlídáme každé <u>dvě hodiny</u>!!!'],
  ], tags: '#dovolena #levnadovolena #zajezd #lastminute #cestovani' },
  { t: 'Věci o letadlech, které ti nikdo neřekl ✈️', i: [
    ['🪟', '<b>Malá dírka v okénku tam je schválně.</b> Vyrovnává tlak mezi skly <u>okna</u>.'],
    ['⛰️', '<b>Tlak v kabině je jako na horách.</b> Odpovídá zhruba 2 000 metrům nad <u>mořem</u>.'],
    ['🧂', '<b>Jídlo v letadle chutná míň.</b> Suchý vzduch a tlak otupí chuť na <u>slané a sladké</u>.'],
    ['🍅', '<b>Proto si lidi dávají rajčatový džus.</b> Nahoře chutná <u>líp než dole</u>.'],
    ['⚡', '<b>Do dopravního letadla uhodí blesk zhruba jednou za rok.</b> A nic se <u>nestane</u>.'],
    ['🚬', '<b>Na záchodě je popelník, i když se nesmí kouřit.</b> Předpisy ho <u>vyžadují</u>!!!'],
  ], tags: '#letadlo #cestovani #zajimavosti #dovolena' },
  { t: 'Dubaj, jak ji neznáš 🇦🇪', i: [
    ['🏙️', '<b>Burdž Chalífa měří 828 metrů.</b> Nejvyšší budova <u>světa</u>.'],
    ['🚓', '<b>Policie jezdí i v superautech.</b> Lamborghini, Bugatti, <u>Ferrari</u>.'],
    ['🌍', '<b>Místní tvoří jen malou část obyvatel.</b> Většina lidí tu jsou <u>cizinci</u>.'],
    ['🌴', '<b>Palmový ostrov je umělý.</b> Navezli ho z písku z <u>mořského dna</u>.'],
    ['📅', '<b>Víkend tu mají v sobotu a v neděli.</b> Dřív to byl pátek a <u>sobota</u>.'],
    ['🔥', '<b>V létě bývá přes 40 °C.</b> Jeď od listopadu do <u>března</u>!!!'],
  ], tags: '#dubaj #emiraty #zajimavosti #dovolena #cestovani' },
  { t: 'Egypt, jak ho neznáš 🐪', i: [
    ['🔺', '<b>Velká pyramida byla nejvyšší stavbou světa skoro 4 000 let.</b> Dokud ji nepřekonaly <u>katedrály</u>.'],
    ['🐠', '<b>V Rudém moři žije přes tisíc druhů ryb.</b> Spousta z nich nikde <u>jinde</u>.'],
    ['🎣', '<b>Hurghada byla ještě před pár desítkami let rybářská vesnice.</b> Dnes má stovky <u>hotelů</u>.'],
    ['👥', '<b>Egypt má přes 100 milionů obyvatel.</b> Skoro všichni žijí kolem <u>Nilu</u>.'],
    ['📅', '<b>Víkend je v pátek a v sobotu.</b> Neděle je pracovní <u>den</u>.'],
    ['🌡️', '<b>V zimě je u moře kolem 22 °C.</b> Proto tam Češi létají <u>nejčastěji</u>!!!'],
  ], tags: '#egypt #hurghada #zajimavosti #dovolena #cestovani' },
  { t: 'Turecko, jak ho neznáš 🇹🇷', i: [
    ['🌉', '<b>Istanbul leží na dvou kontinentech.</b> Přes most přejdeš z Evropy do <u>Asie</u>.'],
    ['🌰', '<b>Většina lískových oříšků na světě je odsud.</b> Možná i ty v tvé <u>Nutelle</u>.'],
    ['🎅', '<b>Svatý Mikuláš žil v dnešním Turecku.</b> Ve městě Myra kousek od <u>Antalye</u>.'],
    ['🍵', '<b>Turci vypijí nejvíc čaje na osobu na světě.</b> Víc než <u>Angličané</u>.'],
    ['🏖️', '<b>Antalya patří k nejnavštěvovanějším městům světa.</b> Hned vedle Londýna a <u>Paříže</u>.'],
    ['🍳', '<b>Turecká snídaně má klidně 20 misek.</b> Na stůl se <u>nevejde</u>!!!'],
  ], tags: '#turecko #antalya #zajimavosti #dovolena #cestovani' },
  { t: 'Řecko, jak ho neznáš 🇬🇷', i: [
    ['🏝️', '<b>Má tisíce ostrovů a ostrůvků.</b> Obydlených je jen kolem <u>dvou set</u>.'],
    ['👍', '<b>„Nai“ znamená ano.</b> A „ochi“ <u>ne</u>. Pozor na to!!!'],
    ['🧀', '<b>Pravá feta smí být jen z Řecka.</b> Název je <u>chráněný</u>.'],
    ['🏅', '<b>Olympijské hry vznikly v Řecku.</b> Před víc než <u>2 700 lety</u>.'],
    ['🫒', '<b>Řekové snědí nejvíc olivového oleje na osobu.</b> Klidně přes 10 litrů <u>ročně</u>.'],
    ['🌊', '<b>Na Krétě je moře nejteplejší v září a říjnu.</b> Ideální na <u>klidnou dovolenou</u>.'],
  ], tags: '#recko #kreta #zajimavosti #dovolena #cestovani' },
  { t: 'Kanáry, jak je neznáš 🌋', i: [
    ['⛰️', '<b>Na Tenerife je nejvyšší hora Španělska.</b> Sopka Teide má 3 715 <u>metrů</u>.'],
    ['🖤', '<b>Některé pláže jsou černé.</b> Písek je ze sopečné <u>lávy</u>.'],
    ['😗', '<b>Na La Gomeře se domlouvají pískáním.</b> Jazyk silbo je zapsaný v <u>UNESCO</u>.'],
    ['🐤', '<b>Kanárek dostal jméno podle ostrovů.</b> Ne <u>naopak</u>!!!'],
    ['🌍', '<b>K Africe mají blíž než k Evropě.</b> Patří ale <u>Španělsku</u>.'],
    ['☀️', '<b>V zimě je tu kolem 21 °C.</b> Věčné jaro, ne <u>tropy</u>.'],
  ], tags: '#kanary #tenerife #zajimavosti #dovolena #cestovani' },
  { t: 'Thajsko, jak ho neznáš 🇹🇭', i: [
    ['🏷️', '<b>Bangkok má nejdelší oficiální jméno města na světě.</b> Má přes <u>160 písmen</u>.'],
    ['🛡️', '<b>Thajsko nikdy nebylo kolonií.</b> Jako jediné v jihovýchodní <u>Asii</u>.'],
    ['🙏', '<b>Hlava je posvátná.</b> Nikoho po ní nehlaď, ani <u>děti</u>.'],
    ['👑', '<b>Krále se nesmí urážet.</b> Hrozí za to i <u>vězení</u>!!!'],
    ['💦', '<b>Nový rok slaví v dubnu vodní bitvou.</b> Svátek se jmenuje <u>Songkran</u>.'],
    ['🌴', '<b>Na Phuketu je od prosince do března sucho.</b> Nejlepší <u>sezóna</u>.'],
  ], tags: '#thajsko #phuket #zajimavosti #dovolena #cestovani' },
  { t: 'Co dělají zkušení cestovatelé na letišti 🧳', i: [
    ['📲', '<b>Odbaví se online den předem.</b> Na letišti jen odevzdají <u>kufr</u>.'],
    ['🎒', '<b>Tekutiny mají v jednom průhledném sáčku.</b> U kontroly jsou <u>první</u>.'],
    ['🔋', '<b>Powerbanku nosí vždycky v příručním.</b> Do kufru se <u>nesmí</u>.'],
    ['💧', '<b>Berou prázdnou láhev.</b> Za kontrolou ji naplní <u>zadarmo</u>.'],
    ['🏷️', '<b>Mají na kufru něco výrazného.</b> Na pásu ho poznají <u>hned</u>.'],
    ['📸', '<b>Fotí si kufr před odletem.</b> Kdyby se ztratil, mají <u>důkaz</u>!!!'],
  ], tags: '#letiste #cestovani #tipy #dovolena' },
  { t: 'Let s dětmi bez nervů 👶', i: [
    ['🍭', '<b>Při startu a přistání ať něco pijí nebo cucají.</b> Méně bolí <u>uši</u>.'],
    ['🎁', '<b>Zabal malé nové hračky.</b> Vytáhni je, až dojde <u>trpělivost</u>.'],
    ['🎧', '<b>Stáhni pohádky dopředu.</b> Na palubě nebude <u>internet</u>.'],
    ['👕', '<b>Náhradní tričko pro dítě i pro sebe.</b> Věř <u>nám</u>!!!'],
    ['🚶', '<b>Před letem ať se vyběhají.</b> Na letišti je místa <u>dost</u>.'],
    ['⏱️', '<b>Na první cestu vyber krátký let.</b> Egypt 4,5 h, Kanáry 5 h, Turecko <u>3 h</u>.'],
  ], tags: '#detiprocestovani #rodinnadovolena #dovolena #tipy' },
  { t: 'Jak se nespálit hned první den ☀️', i: [
    ['⏰', '<b>Krém naneseš 20 minut před sluncem.</b> Ne až na <u>pláži</u>.'],
    ['🔁', '<b>Po koupání znovu.</b> I když píšou <u>voděodolný</u>.'],
    ['🕚', '<b>Od 11 do 15 hodin do stínu.</b> Slunce je tehdy <u>nejsilnější</u>.'],
    ['🌊', '<b>Voda a písek slunce odrážejí.</b> Spálíš se i pod <u>slunečníkem</u>.'],
    ['👂', '<b>Nezapomeň na uši, nárt a temeno.</b> Tam se spálí <u>každý</u>!!!'],
    ['💧', '<b>Pij víc, než se ti chce.</b> U moře ztratíš vody <u>hodně</u>.'],
  ], tags: '#slunce #dovolena #tipy #leto' },
  { t: 'Jak mít z dovolené fotky, které nejsou nuda 📸', i: [
    ['🌅', '<b>Foť hodinu po východu a před západem slunce.</b> Světlo je <u>měkké</u>.'],
    ['🧍', '<b>Nestav se doprostřed.</b> Kousek do strany vypadá <u>líp</u>.'],
    ['👣', '<b>Foť detaily.</b> Jídlo, nohy v písku, <u>ruce</u>.'],
    ['🎥', '<b>Natoč 3 vteřiny videa denně.</b> Na konci máš <u>film</u>.'],
    ['🙈', '<b>Pak telefon odlož.</b> Dovolená je na <u>zážitky</u>!!!'],
  ], tags: '#fotky #dovolena #tipy #cestovani' },
  { t: 'Kam s dětmi v zimě s krátkým letem 👨‍👩‍👧', i: [
    ['🇪🇬', '<b>Egypt – let 4,5 h.</b> Teplé moře i v zimě a hotely s <u>aquaparkem</u>.'],
    ['🇮🇨', '<b>Kanáry – let 5 h.</b> Příjemných 20 °C, bez <u>vedra</u>.'],
    ['🇦🇪', '<b>Dubaj – let 6 h.</b> Pláž, aquaparky a <u>zábava</u>.'],
    ['🇨🇻', '<b>Kapverdy – let 6,5 h.</b> Skoro bez <u>časového posunu</u>.'],
    ['🇹🇷', '<b>Turecko – až na jaře.</b> V zimě je u moře na koupání <u>zima</u>!!!'],
  ], tags: '#rodinnadovolena #deti #zima #dovolena' },
  { t: 'Kam v lednu, když chceš levně a teplo 💸', i: [
    ['🇪🇬', '<b>Egypt.</b> Nejlevnější zimní teplo <u>u nás</u>.'],
    ['🇮🇨', '<b>Kanáry.</b> Dražší než Egypt, ale <u>bez vedra</u>.'],
    ['🇨🇻', '<b>Kapverdy.</b> Exotika za rozumné <u>peníze</u>.'],
    ['🇴🇲', '<b>Omán.</b> Arábie, ale klidnější a <u>levnější</u> než Dubaj.'],
    ['📆', '<b>Leden po svátcích bývá levnější než prosinec.</b> Vánoce a Silvestr se <u>platí</u>!!!'],
  ], tags: '#leden #zima #dovolena #levnadovolena #egypt' },
];

export const FLAG = {
  'Egypt': '🇪🇬', 'Turecko': '🇹🇷', 'Spojené arabské emiráty': '🇦🇪', 'Kanárské ostrovy': '🇮🇨', 'Thajsko': '🇹🇭', 'Řecko': '🇬🇷', 'Tunisko': '🇹🇳',
  'Kapverdské ostrovy': '🇨🇻', 'Maledivy': '🇲🇻', 'Zanzibar': '🇹🇿', 'Dominikánská republika': '🇩🇴', 'Mexiko': '🇲🇽', 'Omán': '🇴🇲', 'Kypr': '🇨🇾',
  'Španělsko': '🇪🇸', 'Mauricius': '🇲🇺', 'Srí Lanka': '🇱🇰', 'Kuba': '🇨🇺', 'Seychely': '🇸🇨', 'Bulharsko': '🇧🇬', 'Itálie': '🇮🇹', 'Portugalsko': '🇵🇹',
};

export const NOTE_CSS = `
.note{position:absolute;inset:0;background:#fff;color:#111;font-family:Inter,'Noto Color Emoji',sans-serif;padding:150px 44px 0}
.nb{display:flex;align-items:center;justify-content:space-between;color:#e0a100;font:600 46px Inter,sans-serif}
.nb .ic{display:flex;gap:34px}.nb .ic i{display:block;width:58px;height:58px;border:5px solid #e0a100;border-radius:50%}
.nb .ic i.sq{border-radius:10px;width:46px}
.nd{text-align:center;color:#8e8e93;font:400 34px Inter,sans-serif;margin:30px 0 34px}
.nt{font:800 var(--ts,88px)/1.08 Inter,'Noto Color Emoji',sans-serif;letter-spacing:-2px;margin-bottom:46px}
.ni{display:flex;gap:16px;font:400 var(--fs,42px)/1.32 Inter,'Noto Color Emoji',sans-serif;margin-bottom:var(--gap,34px);letter-spacing:-.5px}
.ni .e{flex:none;width:1.25em}
.ni b{font-weight:800}.ni u{font-weight:800;text-decoration-thickness:4px;text-underline-offset:6px}
.ni .x{color:#e5261b;font-weight:800}
.nf{margin-top:var(--gap,34px)}
.nf .f1{font:800 42px Inter,'Noto Color Emoji',sans-serif;display:flex;gap:16px;margin-bottom:22px}
.nf .f2{font:400 33px/1.4 Inter,sans-serif;color:#8e8e93}
.nf .f3{font:800 34px Inter,sans-serif;margin-top:8px}
`;

const MONTHS = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
export function noteHtml(n, now = new Date()) {
  const p = new Intl.DateTimeFormat('cs-CZ', { timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(now);
  const g = (t) => +p.find((x) => x.type === t).value;
  const date = `07:${String(10 + (g('day') * 7) % 49).padStart(2, '0')} · ${g('day')}. ${MONTHS[g('month') - 1]} ${g('year')}`;
  const items = n.i.map(([e, h]) => `<div class="ni"><span class="e">${e}</span><span>${h.replace(/!!!/g, '<span class="x">!!!</span>')}</span></div>`).join('');
  return `<div class="note" id="note"><div class="nb"><span>‹ Poznámky</span><span class="ic"><i class="sq"></i><i></i></span></div><div class="nd">${date}</div>`
    + `<div class="nt">${n.t}</div>${items}<div class="nf"><div class="f1"><span>👉</span><span>Sleduj nás, každý den nová poznámka</span></div>`
    + `<div class="f2">Z tisíců zájezdů vybíráme ty, které za svou cenu opravdu stojí. Ceny hlídáme každé dvě hodiny.</div><div class="f3">Červený pomeranč · cervenypomeranc.cz</div></div></div>`;
}
