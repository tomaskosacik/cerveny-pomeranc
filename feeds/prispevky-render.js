// Vykreslí vtipné statické příspěvky 1080×1350 (PNG/JPG) z HTML.
const { chromium } = require('playwright');
const fs = require('fs');
const NM = '/home/claude/cp-repo/feeds/node_modules';
const EMAP = new Map();
for (const e of require(NM + '/emoji-datasource-google/emoji.json')) {
  if (!e.has_img_google) continue;
  for (const u of [e.unified, e.non_qualified].filter(Boolean)) EMAP.set(String.fromCodePoint(...u.split('-').map((x) => parseInt(x, 16))), e.image);
}
const emojify = (h) => h.replace(/\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}]|‍\p{Extended_Pictographic}️?)*/gu, (m) => {
  const img = EMAP.get(m) || EMAP.get(m.replace(/️/g, ''));
  return img ? `<img class="em" src="file://${NM}/emoji-datasource-google/img/google/64/${img}">` : m;
});
const HEAD = `<meta charset="utf-8">
<link rel="stylesheet" href="${NM}/@fontsource/bricolage-grotesque/800.css">
<link rel="stylesheet" href="${NM}/@fontsource/manrope/700.css"><link rel="stylesheet" href="${NM}/@fontsource/manrope/800.css">
<style>*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:Manrope,sans-serif;color:#1a0f08}.em{width:1.1em;height:1.1em;vertical-align:-.18em}
.brand{display:flex;align-items:center;gap:14px;font:800 30px Manrope}.brand img{width:54px;height:54px;border-radius:50%}</style>`;

const bingo = [
  ['🏖️', 'Ručník na lehátku v 6:58'], ['🧦', 'Ponožky v sandálech'], ['🍗', 'Řízek v alobalu už v letadle'], ['🍺', '„To pivo je jak voda“'],
  ['🍽️', 'Pět talířů na snídani'], ['🇨🇿', 'Pozná Čecha na 50 metrů'], ['💸', '„U nás by to stálo polovic“'], ['🥃', 'Becherovka z duty free na pokoji'],
  ['📶', 'Stížnost na Wi-Fi'], ['🦵', 'Fotka nohou s mořem'], ['🍞', 'Rohlíky z bufetu na pláž'], ['🎟️', 'Delegát hned prodává výlety'],
  ['🧳', 'Kufr plný věcí, co nikdo nevzal'], ['🙄', '„Příští rok jedem jinam“'], ['🧴', 'Spálený hned první den'], ['🗣️', 'Hlasitě rozebírá ceny v hotelu'],
];
const bingoHtml = `<!doctype html><html><head>${HEAD}</head><body style="background:#fff3e4">
<div style="padding:54px 50px 0">
  <div style="font:800 30px Manrope;letter-spacing:6px;color:#f2621f">ZAHRAJ SI 👇</div>
  <div style="font:800 104px/.92 'Bricolage Grotesque';letter-spacing:-3px;margin:8px 0 14px">České dovolenkové <span style="color:#f2621f">BINGO</span></div>
  <div style="font:800 34px Manrope;margin-bottom:30px">Kolik políček máš ty? Napiš číslo do komentářů.</div>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
  ${bingo.map(([e, t], i) => `<div style="background:${i % 5 === 0 ? '#ffd23f' : '#fff'};border:5px solid #1a0f08;border-radius:20px;height:200px;padding:14px 12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;box-shadow:6px 6px 0 #1a0f08"><div style="font-size:56px;line-height:1">${e}</div><div style="font:800 25px/1.15 Manrope">${t}</div></div>`).join('')}
  </div>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:34px">
    <div style="font:800 32px Manrope">Označ toho, kdo má <span style="color:#f2621f">BINGO</span> 😄</div>
    <div class="brand"><img src="file:///home/claude/cp-repo/web/icon-192.png">Červený pomeranč</div>
  </div>
</div></body></html>`;

const stats = [
  ['4', 'hádky ještě před odjezdem'], ['47 min', 'hledání pasů, které byly v šuplíku'], ['112×', '„Už tam budem?“'],
  ['3', 'kufry plné věcí, které nikdo nevytáhl'], ['2 300 Kč', 'za „jen jedno pivko“ denně'], ['1 248', 'fotek z dovolené'],
  ['0', 'z nich se doma někdo podíval'], ['1', 'věta na konci: „Příští rok jedem zase“'],
];
const statsHtml = `<!doctype html><html><head>${HEAD}</head><body style="background:#f2621f">
<div style="padding:60px 56px 0;color:#fff">
  <div style="font:800 30px Manrope;letter-spacing:6px;color:#ffe1c4">STATISTIKA, KTEROU ZNÁ KAŽDÝ 📊</div>
  <div style="font:800 110px/.92 'Bricolage Grotesque';letter-spacing:-3px;margin:10px 0 34px">Rodinná dovolená <span style="color:#1a0f08">v číslech</span></div>
  ${stats.map(([n, t], i) => `<div style="display:flex;align-items:baseline;gap:26px;padding:16px 0;border-top:3px solid rgba(255,255,255,.35)"><div style="flex:none;width:300px;font:800 ${n.length > 5 ? 62 : 76}px/1 'Bricolage Grotesque';color:${i === 6 ? '#1a0f08' : '#ffd23f'};-webkit-text-stroke:${i === 6 ? 0 : 2}px #7a1408">${n}</div><div style="font:800 36px/1.15 Manrope">${t}</div></div>`).join('')}
  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:26px;border-top:3px solid rgba(255,255,255,.35);padding-top:24px">
    <div style="font:800 32px Manrope">Co bys přidal ty? 👇</div>
    <div class="brand" style="color:#fff"><img src="file:///home/claude/cp-repo/web/icon-192.png">Červený pomeranč</div>
  </div>
</div></body></html>`;


const pomstaHtml = `<!doctype html><html><head>${HEAD}</head><body style="background:#fff8ee">
<div style="padding:46px 50px 0">
  <div style="font:800 28px Manrope;letter-spacing:6px;color:#f2621f">DOVOLENKOVÁ PRAVDA 🚽</div>
  <div style="font:800 104px/.92 'Bricolage Grotesque';letter-spacing:-3px;margin:8px 0 12px">Faraonova pomsta</div>
  <div style="font:800 35px/1.22 Manrope;margin-bottom:22px">Není to „jiná strava“. Jsou to bakterie. Ozvou se obvykle <span style="background:#ffd23f;padding:0 6px">1–3 dny</span> po tom, co je sníš. Proto to přijde zrovna ve středu.</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">
    <div style="background:#fff;border:5px solid #1a0f08;border-radius:24px;padding:22px 22px;box-shadow:7px 7px 0 #1a0f08">
      <div style="font:800 34px 'Bricolage Grotesque';color:#e5261b;margin-bottom:10px">Kde číhá ⚠️</div>
      ${['🧊 Led v drinku', '🥗 Salát omytý vodou z kohoutku', '🥪 Pomazánka, co na bufetu stojí od oběda', '🍚 Vlažná rýže a majonéza', '🍉 Ovoce, které neloupeš', '🪥 Kartáček vypláchnutý z kohoutku'].map((t) => `<div style="font:700 29px/1.22 Manrope;margin:9px 0">${t}</div>`).join('')}
    </div>
    <div style="background:#fff;border:5px solid #1a0f08;border-radius:24px;padding:22px 22px;box-shadow:7px 7px 0 #1a0f08">
      <div style="font:800 34px 'Bricolage Grotesque';color:#1f9d55;margin-bottom:10px">Co dělají zkušení ✅</div>
      ${['🔥 Jen co je horké a čerstvě udělané', '🍌 Ovoce jen to, co se loupe', '💧 Balená voda i na zuby', '🧼 Ruce před každým bufetem', '⏰ Na bufet hned, jak otevře', '🍹 Drink bez ledu'].map((t) => `<div style="font:700 29px/1.22 Manrope;margin:9px 0">${t}</div>`).join('')}
    </div>
  </div>
  <div style="margin-top:26px;font:700 30px/1.3 Manrope">🌡️ <b>Proč hlavně Egypt a exotika?</b> Teplo, ve kterém se bakteriím daří, a kmeny, na které tvoje střeva nejsou zvyklá. Místní je mají „v sobě“, ty ne.</div>
  <div style="margin-top:22px;background:#1a0f08;color:#fff;border-radius:20px;padding:20px 24px;font:700 29px/1.3 Manrope">🩺 <b style="color:#ffd23f">K lékaři:</b> horečka, krev, trvá to déle než 3 dny, nebo malé dítě, které nepije.</div>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px">
    <div style="font:800 32px/1.2 Manrope">Napiš do komentářů <span style="color:#f2621f">POMSTA</span><br>a uvidíš, co se stane 😏</div>
    <div class="brand"><img src="file:///home/claude/cp-repo/web/icon-192.png">Červený pomeranč</div>
  </div>
</div></body></html>`;

const kvr = [
  ['Grilované ryby a sushi', 'Ryba byla v 18:31. Teď je 18:34.'],
  ['Tradiční místní kuchyně', 'Hranolky, špagety a pomazánka z oběda'],
  ['Dezerty od cukráře', 'Zákusky, co plavou v sirupu'],
  ['Křišťálové moře', 'Řasy, které „zítra odklidí“'],
  ['Pokoj s výhledem na moře', '…když se vykloníš z balkonu'],
  ['5 minut od pláže', '5 minut… autobusem'],
  ['Klidný rodinný hotel', 'Animátor s mikrofonem pod oknem'],
  ['Ultra all inclusive', 'Ultra fronta na pivo'],
  ['Transfer do 30 minut', 'Transfer přes šest dalších hotelů'],
  ['Písečná pláž', 'Písek. A pod ním kameny.'],
];
const kvrHtml = `<!doctype html><html><head>${HEAD}</head><body style="background:#1a0f08;color:#fff">
<div style="padding:48px 48px 0">
  <div style="font:800 28px Manrope;letter-spacing:6px;color:#ff8a3d">ZAŽIL JSI TO? 🍽️</div>
  <div style="font:800 100px/.92 'Bricolage Grotesque';letter-spacing:-3px;margin:8px 0 24px">Katalog <span style="color:#ff8a3d">vs.</span> realita</div>
  <div style="display:grid;grid-template-columns:64px 1fr 1fr;gap:0;border-top:3px solid rgba(255,255,255,.2)">
    <div></div><div style="font:800 26px Manrope;letter-spacing:4px;color:#8fd3ff;padding:12px 0">📖 KATALOG</div><div style="font:800 26px Manrope;letter-spacing:4px;color:#ff8a3d;padding:12px 0">📸 REALITA</div>
    ${kvr.map(([a, b], i) => `<div style="font:800 40px 'Bricolage Grotesque';color:#ffd23f;padding:14px 0;border-top:2px solid rgba(255,255,255,.15)">${i + 1}</div><div style="font:700 31px/1.2 Manrope;color:rgba(255,255,255,.8);padding:15px 18px 15px 0;border-top:2px solid rgba(255,255,255,.15)">${a}</div><div style="font:800 31px/1.2 Manrope;padding:15px 0;border-top:2px solid rgba(255,255,255,.15)">${b}</div>`).join('')}
  </div>
  <div style="margin-top:18px;background:#fff8ee;color:#1a0f08;border-radius:20px;padding:18px 24px;font:700 26px/1.3 Manrope">💡 <b>Jak se tomu vyhnout:</b> v recenzích hledej fotky od hostů a slova <b>„řasy“</b>, <b>„hluk“</b>, <b>„transfer“</b>. Katalog fotí z dronu, hosté z lehátka.</div>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:22px">
    <div style="font:800 32px Manrope">Kolik čísel jsi zažil? 👇</div>
    <div class="brand" style="color:#fff"><img src="file:///home/claude/cp-repo/web/icon-192.png">Červený pomeranč</div>
  </div>
</div></body></html>`;
(async () => {
  const b = await chromium.launch();
  for (const [name, html] of [['faraonova-pomsta', pomstaHtml], ['katalog-vs-realita', kvrHtml]]) {
    fs.writeFileSync(`/home/claude/vtip/${name}.html`, emojify(html));
    const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
    await p.goto(`file:///home/claude/vtip/${name}.html`);
    await p.evaluate(async () => { await document.fonts.load('800 40px "Bricolage Grotesque"', 'BINGO'); await document.fonts.load('800 40px Manrope', 'Č'); await document.fonts.ready; });
    await p.waitForTimeout(300);
    await p.screenshot({ path: `/home/claude/vtip/pomeranc-${name}.png` });
    await p.close();
  }
  await b.close();
})();
