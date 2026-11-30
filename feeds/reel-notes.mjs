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
