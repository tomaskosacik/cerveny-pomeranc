// Červený pomeranč – denní reels z nabídek.
// Jednou denně (od 7:00 Prahy) vybere 3 nabídky a vyrobí z nich videa na výšku 1080×1920:
//   1) „Hádej cenu“ – hotel, o který je na webu největší zájem (nebo nejlepší poměr cena/výkon); cena až na konci
//   2) „A, nebo B?“ – dva hotely za skoro stejné peníze, lidi píšou do komentářů A/B
//   3) „Zlevnilo“ – největší pokles ceny za poslední dny
// Výstup: out/reels/<den>/<n>.mp4 + <n>.jpg (obal) a out/reels/index.json s popisky.
// Hudba se nepřidává schválně – v Instagramu se přidá aktuální zvuk z knihovny (lepší dosah).
//
//   node reels.mjs          zkopíruje uložená videa ze state/reels a případně vyrobí dnešní
//   node reels.mjs --need   exit 0, když je potřeba dnes vyrábět (pro workflow)
//   REELS_FORCE=1           vyrobit i mimo ranní okno / znovu
//   REELS_FAKE_IMG=1        místo stahování fotek vyrobí barevné plochy (lokální test)
import { readFile, writeFile, mkdir, rm, readdir, cp, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { TIPS, FLAG, NOTE_CSS, noteHtml } from './reel-notes.mjs';
import { MYTHS, HINTS, FORMATS, OPINIONS } from './reel-library.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const DATA = process.env.REELS_DATA || join(HERE, 'out/web');
const STATE = join(HERE, 'state/reels');
const OUT = join(HERE, 'out/reels');
const WORK = join(HERE, 'out/.reels-work');
const KEEP_DAYS = 3;
const W = 1080, H = 1920, FPS = 30;
const FF = process.env.FFMPEG || 'ffmpeg';

const pragueDay = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });
const pragueHour = () => +new Date().toLocaleString('en-GB', { timeZone: 'Europe/Prague', hour: '2-digit', hour12: false });
const TODAY = pragueDay();

const readJson = async (p, def) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return def; } };

async function stateIndex() { return readJson(join(STATE, 'index.json'), { days: [] }); }
// zvyš při změně formátů – dnešní sada se pak vyrobí znovu i bez ručního spuštění
const REELS_VERSION = 4;
async function need() {
  if (process.env.REELS_FORCE) return true;
  const idx = await stateIndex();
  return pragueHour() >= 7 && !idx.days.some((d) => d.day === TODAY && d.items && d.items.length && d.v === REELS_VERSION);
}

if (process.argv.includes('--need')) process.exit((await need()) ? 0 : 1);

// ------------------------------------------------------------ pomocné texty
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ostatni';
const NB = ' ';
const kc = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NB) + NB + 'Kč';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const AIR = { PRG: 'Prahy', OSR: 'Ostravy', BRQ: 'Brna', PED: 'Pardubic', KTW: 'Katovic', VIE: 'Vídně', BTS: 'Bratislavy', BUD: 'Budapešti', KRK: 'Krakova', WAW: 'Varšavy', LEJ: 'Lipska', DRS: 'Drážďan', BER: 'Berlína', MUC: 'Mnichova', NUE: 'Norimberka' };
const BOARD = { AI: 'all inclusive', UAI: 'ultra all inclusive', HB: 'polopenze', BB: 'snídaně', FB: 'plná penze', RO: 'bez stravy' };
const SHORT_CTRY = { 'Spojené arabské emiráty': 'Emiráty', 'Dominikánská republika': 'Dominikána', 'Kapverdské ostrovy': 'Kapverdy', 'Kanárské ostrovy': 'Kanáry' };
const TAG = (s) => '#' + norm(s).replace(/[^a-z0-9]/g, '');
const nights = (n) => `${n} ${n === 1 ? 'noc' : n < 5 ? 'noci' : 'nocí'}`;
const dm = (iso) => { const [, m, d] = iso.split('-'); return `${+d}.${NB}${+m}.`; };
const place = (h) => { const loc = (h.loc || '').split(/[,(/]| a další/)[0].trim(); return loc && loc.length <= 20 && norm(loc) !== norm(h.ctry) ? `${loc}, ${SHORT_CTRY[h.ctry] || h.ctry}` : (SHORT_CTRY[h.ctry] || h.ctry); };
const POPULAR = new Set(['Egypt', 'Turecko', 'Spojené arabské emiráty', 'Kanárské ostrovy', 'Thajsko', 'Řecko', 'Tunisko', 'Kapverdské ostrovy', 'Maledivy', 'Zanzibar', 'Dominikánská republika', 'Mexiko', 'Omán', 'Kypr', 'Španělsko', 'Mauricius', 'Srí Lanka', 'Kuba', 'Seychely', 'Bulharsko', 'Itálie', 'Portugalsko']);

// ------------------------------------------------------------ výběr nabídek
async function pickOffers() {
  const J = JSON.parse(await readFile(join(DATA, 'main.json'), 'utf8'));
  const HS = J.h.map((h) => ({ gid: h[0], name: h[1], stars: Math.max(0, Math.min(5, h[2] || 0)), ctry: h[3], loc: h[4], rating: h[5] || 0, reviews: h[6] || 0, img: h[7] }));
  const gal = new Map();
  for (const f of await readdir(join(DATA, 'd')).catch(() => [])) {
    const D = await readJson(join(DATA, 'd', f), {});
    for (const [gid, v] of Object.entries(D.h || {})) gal.set(gid, v.g || []);
  }
  const now = Date.now();
  const best = new Map(); // gid -> nejlepší termín
  for (const r of J.o) {
    const h = HS[r[0]]; if (!h || h.stars < 4 || !POPULAR.has(h.ctry)) continue;
    const n = r[3] || 7, dep = r[2], days = (Date.parse(dep + 'T00:00:00Z') - now) / 864e5;
    if (days < 4 || n < 5 || n > 10 || r[6] < 6000) continue;
    const photos = [...new Set([h.img, ...(gal.get(h.gid) || [])].filter(Boolean))];
    if (photos.length < 3) continue;
    const hist = Array.isArray(r[10]) && r[10].length > 1 ? r[10] : [r[6]];
    const mx = Math.max(...hist);
    const o = { h, photos, dep, n, air: r[4], board: r[5] || '', ppp: r[6], disc: r[7] || 0, hist, drop: mx - r[6], dropPct: mx ? (mx - r[6]) / mx : 0, ppn: r[6] / n, okey: r[8] };
    const cur = best.get(h.gid);
    const pref = (x) => (x.n >= 6 && x.n <= 8 ? 0 : 1);
    if (!cur || pref(o) < pref(cur) || (pref(o) === pref(cur) && o.ppp < cur.ppp)) best.set(h.gid, o);
  }
  const C = [...best.values()];
  // poměr cena/výkon: o kolik je cena za noc pod mediánem země a hvězd
  const grp = new Map();
  for (const o of C) { const k = o.h.ctry + o.h.stars; (grp.get(k) || grp.set(k, []).get(k)).push(o.ppn); }
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  for (const o of C) { const g = grp.get(o.h.ctry + o.h.stars); o.value = g.length >= 4 ? med(g) / o.ppn : 1; o.value *= 1 + (o.h.rating >= 8 && o.h.reviews >= 25 ? 0.15 : 0) + (o.h.stars >= 5 ? 0.1 : 0); }

  // nedávno použité hotely (7 dní) přeskočit
  const used = new Set();
  const idx = await stateIndex();
  for (const d of idx.days) if (d.day >= pragueDay(new Date(now - 7 * 864e5))) for (const it of d.items || []) for (const g of it.gids || []) used.add(g);
  const free = (o) => !used.has(o.h.gid);

  // zájem z webu (posledních 3 dní)
  let zajem = [];
  try { const r = await fetch('https://cervenypomeranc.cz/api/zajem', { signal: AbortSignal.timeout(15000) }); if (r.ok) zajem = (await r.json()).o || []; } catch {}
  const zScore = new Map(zajem.map((z) => [z.o, z.det + 3 * z.sav + 4 * z.wat + 3 * z.sha + 4 * z.cli]));

  const out = [];
  const take = (o) => { used.add(o.h.gid); return o; };
  // 1) hádej cenu
  const byInterest = C.filter((o) => free(o) && (zScore.get(o.h.gid) || 0) >= 3).sort((a, b) => zScore.get(b.h.gid) - zScore.get(a.h.gid));
  let g = byInterest[0];
  const hot = !!g;
  if (!g) g = C.filter((o) => free(o) && o.n >= 6 && /AI|UAI/.test(o.board) && o.value >= 1.15).sort((a, b) => b.value - a.value)[0];
  if (g) out.push({ kind: 'guess', hot, o: [take(g)] });
  // 2) A, nebo B?
  const pool = C.filter((o) => free(o) && o.n >= 6 && o.n <= 8 && o.value >= 1).sort((a, b) => b.value - a.value).slice(0, 120);
  let pair = null, pv = 0;
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const a = pool[i], b = pool[j];
    if (a.h.ctry === b.h.ctry || Math.abs(a.ppp - b.ppp) / Math.min(a.ppp, b.ppp) > 0.07) continue;
    const v = a.value + b.value; if (v > pv) { pv = v; pair = [a, b]; }
  }
  if (pair) out.push({ kind: 'ab', o: pair.map(take) });
  // 3) zlevnilo
  const d = C.filter((o) => free(o) && o.drop >= 1500 && o.dropPct >= 0.07).sort((a, b) => b.drop * (1 + b.dropPct) - a.drop * (1 + a.dropPct))[0]
    || C.filter((o) => free(o) && o.value >= 1.2).sort((a, b) => b.value - a.value)[0];
  if (d) out.push({ kind: d.drop >= 1500 ? 'drop' : 'deal', o: [take(d)] });
  return { picks: out, C, used };
}

// ------------------------------------------------------------ fotky
async function getPhoto(url, file, i) {
  if (process.env.REELS_FAKE_IMG) {
    const c = ['0x1f6fa8', '0xf28a3c', '0x0fa3a3', '0x2c6f9e', '0xe98a3f', '0x167aa0'][i % 6];
    execFileSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `gradients=s=1200x800:c0=${c}:c1=0xffe0b0:x0=0:y0=0:x1=1200:y1=800:d=1`, '-frames:v', '1', file]);
    return file;
  }
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 CervenyPomeranc-reels' } });
  if (!r.ok) throw new Error('foto ' + r.status);
  const raw = file + '.raw';
  await writeFile(raw, Buffer.from(await r.arrayBuffer()));
  execFileSync(FF, ['-v', 'error', '-y', '-i', raw, '-frames:v', '1', '-q:v', '2', file]);
  const s = await stat(file); if (s.size < 15000) throw new Error('malá fotka');
  return file;
}
async function photos(o, dir, need) {
  const got = [];
  for (let i = 0; i < o.photos.length && got.length < need; i++) {
    try { got.push(await getPhoto(o.photos[i], join(dir, `${o.h.gid}-${i}.jpg`), i)); } catch {}
  }
  if (!got.length) throw new Error('bez fotek ' + o.h.name);
  while (got.length < need) got.push(got[got.length % Math.max(1, got.length)]);
  return got;
}

// ------------------------------------------------------------ grafika (HTML → průhledné PNG)
const CSS = `
*{box-sizing:border-box;margin:0}html,body{width:${W}px;height:${H}px;background:transparent;overflow:hidden}
body{font-family:Manrope,'Noto Color Emoji',sans-serif;color:#fff;position:relative;-webkit-font-smoothing:antialiased}
.gt{position:absolute;left:0;right:0;top:0;height:900px;background:linear-gradient(180deg,rgba(0,0,0,.72),rgba(0,0,0,.35) 55%,transparent)}
.gb{position:absolute;left:0;right:0;bottom:0;height:1150px;background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,.55) 55%,transparent)}
.dim{position:absolute;inset:0;background:rgba(10,8,6,.55)}
.top{position:absolute;left:72px;right:72px;top:210px}
.mid{position:absolute;left:72px;right:72px;top:50%;transform:translateY(-55%)}
.low{position:absolute;left:72px;right:72px;bottom:430px}
.hk{font:800 104px/0.98 'Bricolage Grotesque','Noto Color Emoji',sans-serif;letter-spacing:-2px;text-shadow:0 4px 30px rgba(0,0,0,.35)}
.hk em{font-style:normal;color:#ff8a3d}
.chip{display:inline-block;background:#f2621f;color:#fff;font:800 34px Manrope,'Noto Color Emoji',sans-serif;letter-spacing:3px;text-transform:uppercase;padding:14px 24px;border-radius:14px;margin-bottom:30px}
.chip.w{background:#fff;color:#111}
.nm{font:800 70px/1.02 'Bricolage Grotesque','Noto Color Emoji',sans-serif;letter-spacing:-1px}
.st{color:#ffbf1f;font-size:52px;letter-spacing:6px;margin-top:14px}
.ln{font:700 44px/1.3 Manrope,'Noto Color Emoji',sans-serif;margin-top:22px;color:rgba(255,255,255,.92)}
.big{font:800 220px/0.9 'Bricolage Grotesque','Noto Color Emoji',sans-serif;letter-spacing:-6px}
.pp{font:800 168px/0.92 'Bricolage Grotesque','Noto Color Emoji',sans-serif;letter-spacing:-5px}
.sub{font:700 48px/1.25 Manrope,'Noto Color Emoji',sans-serif;margin-top:26px;color:rgba(255,255,255,.9)}
.old{font:700 52px Manrope,'Noto Color Emoji',sans-serif;color:rgba(255,255,255,.7);text-decoration:line-through;text-decoration-color:#ff5a3c;text-decoration-thickness:6px;margin-top:20px}
.brand{position:absolute;left:72px;right:72px;bottom:300px;display:flex;align-items:center;gap:22px;font:800 40px Manrope,'Noto Color Emoji',sans-serif}
.brand i{display:inline-block;width:64px;height:64px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ffb36b,#f2621f 60%,#c2410c);box-shadow:inset 0 0 0 6px rgba(255,255,255,.25)}
.brand small{display:block;font:700 32px Manrope,'Noto Color Emoji',sans-serif;color:rgba(255,255,255,.75)}
.ab{position:absolute;width:150px;height:150px;border-radius:28px;background:#f2621f;font:800 110px/150px 'Bricolage Grotesque','Noto Color Emoji',sans-serif;text-align:center}
.cmt{display:inline-flex;align-items:center;gap:18px;background:#fff;color:#111;font:800 50px Manrope,'Noto Color Emoji',sans-serif;padding:24px 34px;border-radius:999px;margin-top:40px}
.half{position:absolute;left:0;right:0;height:960px}
.half .ab{left:60px;top:60px}
.half.b{top:960px}.half.b .ab{top:auto;bottom:60px}
.half .px{position:absolute;right:60px;top:70px;}.half.b .px{top:auto;bottom:70px;}.half .px{font:800 76px 'Bricolage Grotesque','Noto Color Emoji',sans-serif;text-shadow:0 4px 24px rgba(0,0,0,.6)}
.split{position:absolute;left:0;right:0;top:960px;height:8px;margin-top:-4px;background:#fff}
.opt{font:800 92px/1.25 'Bricolage Grotesque','Noto Color Emoji',sans-serif;margin-top:24px}.opt span{display:inline-block;min-width:96px;color:#ff8a3d}
.verdict{font:800 190px/0.9 'Bricolage Grotesque',sans-serif;letter-spacing:-5px}.verdict.ok{color:#3ddc84}.verdict.no{color:#ff5a3c}
.hint{font:800 40px Manrope,sans-serif;letter-spacing:4px;text-transform:uppercase;color:#ff8a3d;margin-bottom:18px}
.hk.s{font-size:84px}
.num{position:absolute;right:72px;top:210px;font:800 44px Manrope,sans-serif;background:rgba(0,0,0,.55);padding:12px 22px;border-radius:14px}
.vs{position:absolute;left:50%;top:960px;transform:translate(-50%,-50%);width:200px;height:200px;border-radius:50%;background:#111;border:8px solid #fff;font:800 70px/184px 'Bricolage Grotesque','Noto Color Emoji',sans-serif;text-align:center}
`;
const ANIM_CSS = `
@keyframes slam{0%{transform:scale(2.6) rotate(-6deg);opacity:0}55%{transform:scale(.92) rotate(1deg);opacity:1}75%{transform:scale(1.06)}100%{transform:scale(1) rotate(0)}}
@keyframes pop{0%{transform:scale(0);opacity:0}60%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}
@keyframes slideL{0%{transform:translateX(-120%)}70%{transform:translateX(4%)}100%{transform:translateX(0)}}
@keyframes slideR{0%{transform:translateX(120%)}70%{transform:translateX(-4%)}100%{transform:translateX(0)}}
@keyframes stamp{0%{transform:scale(3.2) rotate(-28deg);opacity:0}60%{transform:scale(.9) rotate(-8deg);opacity:1}100%{transform:scale(1) rotate(-8deg);opacity:1}}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:.35}}
@keyframes shake{0%,100%{transform:rotate(-8deg)}25%{transform:rotate(-4deg)}75%{transform:rotate(-12deg)}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
.A{animation-fill-mode:both;animation-timing-function:cubic-bezier(.2,.8,.2,1)}
.po{position:absolute;left:0;right:0;top:0;bottom:0}
.vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,rgba(0,0,0,0) 30%,rgba(0,0,0,.55) 100%),linear-gradient(180deg,rgba(0,0,0,.55),rgba(0,0,0,0) 35%,rgba(0,0,0,0) 55%,rgba(0,0,0,.8))}
.stp{position:absolute;left:60px;top:190px;background:#e5261b;color:#fff;font:800 50px/1 'Bricolage Grotesque',sans-serif;padding:18px 30px;border:6px solid #fff;border-radius:18px;letter-spacing:1px;box-shadow:0 10px 30px rgba(0,0,0,.4);transform-origin:center}
.dst{position:absolute;left:56px;right:40px;top:330px;font:800 170px/.92 'Bricolage Grotesque',sans-serif;letter-spacing:-5px;color:#fff;text-transform:uppercase;-webkit-text-stroke:4px #1a0f08;paint-order:stroke fill;text-shadow:0 8px 0 #f2621f,0 14px 30px rgba(0,0,0,.5)}
.za{font:800 70px 'Bricolage Grotesque',sans-serif;color:#fff;-webkit-text-stroke:3px #1a0f08;paint-order:stroke fill;margin-right:18px;vertical-align:middle}
.prc{position:absolute;left:50px;right:40px;top:560px;transform-origin:20% 50%}
.prc b{display:inline-block;font:800 200px/.95 'Bricolage Grotesque',sans-serif;letter-spacing:-7px;color:#ffd23f;-webkit-text-stroke:6px #7a1408;paint-order:stroke fill;text-shadow:0 10px 0 #c81e1e,0 18px 40px rgba(0,0,0,.55);vertical-align:middle}
.pp2{font:800 44px Manrope,sans-serif;color:#fff;margin:6px 0 0 8px;text-shadow:0 3px 12px rgba(0,0,0,.7)}
.nts{position:absolute;right:56px;top:470px;background:#ffd23f;color:#1a0f08;font:800 54px/1 'Bricolage Grotesque',sans-serif;padding:22px 26px;border-radius:50%;width:210px;height:210px;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(10deg);border:6px solid #1a0f08}
.nts small{font:800 32px Manrope,sans-serif}
.ics{position:absolute;left:44px;right:44px;top:900px;display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
.ic{background:#fff;color:#1a0f08;border-radius:26px;padding:24px 10px 20px;text-align:center;font:800 30px/1.15 Manrope,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);border-bottom:8px solid #f2621f}
.ic .em{width:76px;height:76px;display:block;margin:0 auto 12px}
.hn{position:absolute;left:56px;right:56px;top:1120px;font:800 52px/1.1 Manrope,sans-serif;color:#fff;text-shadow:0 3px 14px rgba(0,0,0,.8)}
.hn span{color:#ffd23f}
.cta{position:absolute;left:44px;right:44px;top:1370px;background:#f2621f;color:#fff;font:800 54px/1.1 'Bricolage Grotesque',sans-serif;text-align:center;padding:28px 20px;border-radius:24px;border:6px solid #fff;box-shadow:0 12px 30px rgba(0,0,0,.4)}
.cnt{position:absolute;right:56px;top:190px;background:#1a0f08;color:#fff;font:800 56px 'Bricolage Grotesque',sans-serif;padding:14px 28px;border-radius:18px;border:5px solid #fff}
.boom{position:absolute;width:330px;height:330px;display:flex;align-items:center;justify-content:center;background:#ffd23f;color:#c81e1e;font:800 92px 'Bricolage Grotesque',sans-serif;clip-path:polygon(50% 0,61% 18%,82% 8%,78% 30%,100% 34%,84% 50%,100% 66%,78% 70%,82% 92%,61% 82%,50% 100%,39% 82%,18% 92%,22% 70%,0 66%,16% 50%,0 34%,22% 30%,18% 8%,39% 18%);transform:rotate(-12deg)}
.bub{position:absolute;background:#fff;color:#1a0f08;font:800 58px/1.12 'Bricolage Grotesque',sans-serif;padding:28px 34px;border-radius:34px;border:6px solid #1a0f08;box-shadow:8px 8px 0 #1a0f08}
.bub:after{content:"";position:absolute;left:70px;bottom:-40px;border:20px solid transparent;border-top:26px solid #1a0f08}
`;
let browser, ctx;
const FONT_CSS = ['bricolage-grotesque/800.css', 'manrope/700.css', 'manrope/800.css', 'inter/400.css', 'inter/700.css', 'inter/800.css'];
let EMAP;
function emojify(html) {
  if (!EMAP) {
    EMAP = new Map();
    for (const e of require('emoji-datasource-google/emoji.json')) {
      if (!e.has_img_google) continue;
      for (const u of [e.unified, e.non_qualified].filter(Boolean)) EMAP.set(String.fromCodePoint(...u.split('-').map((x) => parseInt(x, 16))), e.image);
    }
  }
  return html.replace(/\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}]|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu, (m) => {
    const img = EMAP.get(m) || EMAP.get(m.replace(/\uFE0F/g, ''));
    return img ? `<img class="em" src="/em/${img}" alt="">` : m;
  });
}
async function openPage(html, extraCss = '') {
  if (!browser) {
    const { chromium } = require('playwright'); browser = await chromium.launch();
    ctx = await browser.newContext({ viewport: { width: W, height: H } });
    await ctx.route('https://r.local/**', async (route) => {
      const u = new URL(route.request().url());
      if (u.pathname.startsWith('/as/')) {
        try { return route.fulfill({ status: 200, contentType: 'image/jpeg', body: await readFile(join(HERE, 'assets', u.pathname.slice(4))) }); } catch { return route.fulfill({ status: 404, body: '' }); }
      }
      if (u.pathname.startsWith('/em/')) {
        try { return route.fulfill({ status: 200, contentType: 'image/png', body: await readFile(join(HERE, 'node_modules/emoji-datasource-google/img/google/64', u.pathname.slice(4))) }); } catch { return route.fulfill({ status: 404, body: '' }); }
      }
      if (u.pathname.startsWith('/fs/')) {
        const f = join(HERE, 'node_modules/@fontsource', decodeURIComponent(u.pathname.slice(4)));
        const ct = f.endsWith('.css') ? 'text/css' : f.endsWith('.woff2') ? 'font/woff2' : 'font/woff';
        try { return route.fulfill({ status: 200, contentType: ct, body: await readFile(f) }); } catch { return route.fulfill({ status: 404, body: '' }); }
      }
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: ctx.__html });
    });
  }
  ctx.__html = `<!doctype html><html><head><meta charset="utf-8">${FONT_CSS.map((c) => `<link rel="stylesheet" href="/fs/${c}">`).join('')}<style>${CSS}${NOTE_CSS}${ANIM_CSS}${extraCss}.em{height:1.08em;width:1.08em;vertical-align:-0.17em;display:inline-block}</style></head><body>${emojify(html)}</body></html>`;
  const page = await ctx.newPage();
  await page.goto('https://r.local/p', { waitUntil: 'load' });
  await page.evaluate(async () => {
    const t = document.body.innerText || 'Aá';
    await Promise.all(['800 40px "Bricolage Grotesque"', '700 40px Manrope', '800 40px Manrope', '400 40px Inter', '700 40px Inter', '800 40px Inter'].map((f) => document.fonts.load(f, t)));
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));
  });
  return page;
}
async function png(html, file) {
  const page = await openPage(html);
  await page.evaluate(() => {
    const n = document.getElementById('note'); if (!n) return;
    const end = () => n.querySelector('.nf').getBoundingClientRect().bottom;
    let fs = 60;
    const set = () => { n.style.setProperty('--fs', fs + 'px'); n.style.setProperty('--ts', Math.round(fs * 2.05) + 'px'); n.style.setProperty('--gap', Math.round(fs * 0.72) + 'px'); };
    set(); while (end() > 1540 && fs > 30) { fs -= 1; set(); }
  });
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
  return file;
}

// animace: HTML s CSS animacemi → sekvence průhledných PNG (snímek po snímku, deterministicky)
async function frames(html, dur, dir) {
  await mkdir(dir, { recursive: true });
  const page = await openPage(html);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
  const N = Math.round(dur * FPS);
  for (let i = 0; i < N; i++) {
    await page.evaluate((ms) => document.getAnimations().forEach((a) => { a.currentTime = ms; }), (i * 1000) / FPS);
    await page.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.png'), omitBackground: true });
  }
  await page.close();
  return dir;
}

// ------------------------------------------------------------ video
// scéna: { img | split:[a,b], dur, blur, zoom:'in'|'out', ov:[{png, at}] }
function renderScene(sc, file) {
  const D = sc.dur, frames = Math.round(D * FPS);
  const args = ['-v', 'error', '-y'];
  let f = '';
  if (sc.split) {
    args.push('-loop', '1', '-t', String(D), '-i', sc.split[0], '-loop', '1', '-t', String(D), '-i', sc.split[1]);
    f += `[0:v]scale=${W}:${H / 2}:force_original_aspect_ratio=increase,crop=${W}:${H / 2},setsar=1[a];[1:v]scale=${W}:${H / 2}:force_original_aspect_ratio=increase,crop=${W}:${H / 2},setsar=1[b];[a][b]vstack,fps=${FPS},format=yuv420p[bg0];`;
  } else {
    args.push('-loop', '1', '-framerate', String(FPS), '-t', String(D), '-i', sc.img);
    const z = sc.zoom === 'out' ? `if(eq(on,0),1.14,max(zoom-${(0.14 / frames).toFixed(5)},1))` : `min(zoom+${(0.14 / frames).toFixed(5)},1.14)`;
    f += `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,scale=${W * 2}:${H * 2},zoompan=z='${z}':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${W}x${H}:fps=${FPS}`;
    if (sc.blur) f += `,boxblur=28:2,eq=brightness=-0.12:saturation=1.15`;
    f += `,format=yuv420p[bg0];`;
  }
  const base = sc.split ? 2 : 1;
  let last = 'bg0';
  (sc.ov || []).forEach((o, i) => {
    if (o.seq) {
      args.push('-framerate', String(FPS), '-i', join(o.seq, '%04d.png'));
      f += `[${base + i}:v]format=rgba[o${i}];[${last}][o${i}]overlay=0:0:format=auto:eof_action=repeat[bg${i + 1}];`;
      last = `bg${i + 1}`; return;
    }
    args.push('-loop', '1', '-t', String(D), '-i', o.png);
    f += `[${base + i}:v]format=rgba,fade=t=in:st=${o.at || 0}:d=${o.fade ?? 0.3}:alpha=1[o${i}];[${last}][o${i}]overlay=0:0:format=auto[bg${i + 1}];`;
    last = `bg${i + 1}`;
  });
  f += `[${last}]trim=duration=${D},setpts=PTS-STARTPTS,format=yuv420p[v]`;
  args.push('-filter_complex', f, '-map', '[v]', '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', file);
  execFileSync(FF, args, { stdio: ['ignore', 'inherit', 'inherit'] });
}
function concat(files, out, cover) {
  const list = join(WORK, 'list-' + Date.now() + '.txt');
  require('node:fs').writeFileSync(list, files.map((f) => `file '${f}'`).join('\n'));
  execFileSync(FF, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '25', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', out]);
  execFileSync(FF, ['-v', 'error', '-y', '-ss', String(cover), '-i', out, '-frames:v', '1', '-q:v', '3', out.replace(/\.mp4$/, '.jpg')]);
}

const brand = (line = 'Každý den nové poklady · odkaz v profilu') => `<div class="brand"><i></i><div>Červený pomeranč<small>${esc(line)}</small></div></div>`;
const facts = (o) => `${nights(o.n)} · ${BOARD[o.board] || 'strava dle nabídky'}<br>letenka z ${AIR[o.air] || o.air} · odlet ${dm(o.dep)}`;
const stars = (n) => '★'.repeat(n);

async function makeReel(item, n, dir) {
  const t = join(WORK, `r${n}`); await mkdir(t, { recursive: true });
  const P = (name) => join(t, name + '.png');
  const scenes = [];
  let caption = '', title = '', cover = 0.9;
  if (item.kind === 'guess' || item.kind === 'drop' || item.kind === 'deal') {
    const o = item.o[0], h = o.h, ph = await photos(o, t, 4);
    const pl = place(h);
    let hook, chip;
    if (item.kind === 'guess') {
      chip = item.hot ? 'Teď nejvíc ukládáte' : pl;
      hook = `Kolik stojí <em>týden</em> v${NB}tomhle hotelu?`;
      title = 'Hádej cenu';
    } else if (item.kind === 'drop') {
      chip = 'Zlevnilo';
      hook = `O <em>${kc(o.drop)}</em> levnější než před pár dny`;
      title = 'Zlevnilo';
    } else {
      chip = pl; hook = `Tohle za tu cenu <em>nedává smysl</em>`; title = 'Poklad dne';
    }
    scenes.push({ img: ph[0], dur: 3.0, zoom: 'in', ov: [{ png: await png(`<div class="gt"></div><div class="top"><span class="chip">${esc(chip)}</span><div class="hk">${hook}</div></div>`, P('a')), at: 0.1 }] });
    scenes.push({ img: ph[1], dur: 2.8, zoom: 'out', ov: [{ png: await png(`<div class="gb"></div><div class="low"><span class="chip w">${esc(pl)}</span><div class="nm">${esc(h.name)}</div><div class="st">${stars(h.stars)}</div><div class="ln">${facts(o)}</div></div>`, P('b')), at: 0.15 }] });
    if (item.kind === 'guess') {
      scenes.push({ img: ph[2], dur: 2.6, zoom: 'in', ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="hk">Tipni si.<br><em>Kolik</em> na osobu?</div><div class="cmt">Napiš do komentářů ↓</div></div>`, P('c')), at: 0.1 }] });
      scenes.push({ img: ph[3], dur: 1.2, zoom: 'out', ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="big">3… 2… 1…</div></div>`, P('d')), at: 0, fade: 0.1 }] });
      scenes.push({ img: ph[0], dur: 3.6, blur: true, zoom: 'out', ov: [
        { png: await png(`<div class="dim"></div><div class="mid"><div class="sub">${nights(o.n)} · ${esc(BOARD[o.board] || '')} · letenka</div><div class="pp">${kc(o.ppp)}</div><div class="sub">na osobu. Trefil ses?</div></div>${brand()}`, P('e')), at: 0.05, fade: 0.2 }] });
      caption = `Kolik myslíš, že stojí týden tady? 🤔 Tipni si do komentářů, než dojedeš na konec videa 👇\n\n${h.name} ${stars(h.stars)} · ${pl}\n${nights(o.n)} · ${BOARD[o.board] || ''} · letenka z ${AIR[o.air] || o.air} · odlet ${dm(o.dep).replace(NB, ' ')}\n\nKaždý den vybíráme 12 zájezdů, které za svou cenu opravdu stojí. Odkaz v profilu 🍊\n\n${TAG(h.ctry)} #dovolena #zajezd #lastminute #allinclusive #cestovani`;
      cover = 1.2;
    } else {
      const old = Math.max(...o.hist);
      scenes.push({ img: ph[2], dur: 3.4, blur: true, zoom: 'in', ov: [
        { png: await png(`<div class="dim"></div><div class="mid">${item.kind === 'drop' ? `<div class="old">${kc(old)}</div>` : ''}<div class="pp">${kc(o.ppp)}</div><div class="sub">na osobu · ${nights(o.n)} · ${esc(BOARD[o.board] || '')}</div></div>`, P('c')), at: 0.05 }] });
      scenes.push({ img: ph[3], dur: 3.0, zoom: 'out', ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="hk">Bral${NB}bys?</div><div class="cmt">Napiš ANO, nebo NE ↓</div><div class="sub">a označ, s kým bys jel 👇</div></div>${brand()}`, P('d')), at: 0.1 }] });
      caption = (item.kind === 'drop'
        ? `Tenhle hotel za posledních pár dní zlevnil o ${kc(o.drop).replace(NB, ' ').replace(NB, ' ')} 📉 Bral bys? Napiš ANO, nebo NE, a označ, s kým bys jel 👇`
        : `Tohle za tu cenu fakt nedává smysl 👀 Bral bys? Napiš ANO, nebo NE, a označ, s kým bys jel 👇`)
        + `\n\n${h.name} ${stars(h.stars)} · ${pl}\n${nights(o.n)} · ${BOARD[o.board] || ''} · letenka z ${AIR[o.air] || o.air} · odlet ${dm(o.dep).replace(NB, ' ')}\nTeď za ${kc(o.ppp).replace(/ /g, ' ')} na osobu\n\nCeny hlídáme každé dvě hodiny. Odkaz v profilu 🍊\n\n${TAG(h.ctry)} #dovolena #zajezd #lastminute #slevy #cestovani`;
    }
  } else if (item.kind === 'ab') {
    const [a, b] = item.o, pa = await photos(a, t, 2), pb = await photos(b, t, 2);
    title = 'A, nebo B?';
    const card = (x, L) => `<div class="gb"></div><div class="low"><span class="chip">${L} · ${esc(place(x.h))}</span><div class="nm">${esc(x.h.name)}</div><div class="st">${stars(x.h.stars)}</div><div class="ln">${facts(x)}</div></div>`;
    scenes.push({ split: [pa[0], pb[0]], dur: 2.8, ov: [{ png: await png(`<div class="half"><div class="ab">A</div></div><div class="half b"><div class="ab">B</div></div><div class="split"></div>`, P('a0')), at: 0, fade: 0.01 }, { png: await png(`<div class="mid" style="top:960px"><div class="hk" style="text-align:center;font-size:96px;background:#111;padding:26px 30px;border-radius:26px">Za skoro stejné peníze.<br><em>Kam bys jel?</em></div></div>`, P('a1')), at: 0.25 }] });
    scenes.push({ img: pa[0], dur: 2.6, zoom: 'in', ov: [{ png: await png(card(a, 'A'), P('b')), at: 0.1 }] });
    scenes.push({ img: pa[1], dur: 1.6, zoom: 'out', ov: [{ png: await png(`<div class="gb"></div><div class="low"><span class="chip">A</span><div class="pp">${kc(a.ppp)}</div><div class="sub">na osobu</div></div>`, P('c')), at: 0.05 }] });
    scenes.push({ img: pb[0], dur: 2.6, zoom: 'in', ov: [{ png: await png(card(b, 'B'), P('d')), at: 0.1 }] });
    scenes.push({ img: pb[1], dur: 1.6, zoom: 'out', ov: [{ png: await png(`<div class="gb"></div><div class="low"><span class="chip">B</span><div class="pp">${kc(b.ppp)}</div><div class="sub">na osobu</div></div>`, P('e')), at: 0.05 }] });
    scenes.push({ split: [pa[1], pb[1]], dur: 3.2, ov: [{ png: await png(`<div class="half"><div class="ab">A</div><div class="px">${kc(a.ppp)}</div></div><div class="half b"><div class="ab">B</div><div class="px">${kc(b.ppp)}</div></div><div class="split"></div><div class="mid" style="top:960px;text-align:center"><div class="cmt" style="margin:0;font-size:60px">Napiš A, nebo B ↓</div></div>`, P('f')), at: 0.05 }] });
    const ln = (x, L) => `${L}) ${x.h.name} ${stars(x.h.stars)} · ${place(x.h)} · ${nights(x.n)}, ${BOARD[x.board] || ''} · ${kc(x.ppp).replace(/ /g, ' ')}`;
    caption = `A, nebo B? 🤔 Za skoro stejné peníze. Napiš do komentářů, kam bys jel ty 👇\n\n${ln(a, 'A')}\n${ln(b, 'B')}\nCena na osobu včetně letenky.\n\nKaždý den vybíráme 12 zájezdů, které za svou cenu stojí. Odkaz v profilu 🍊\n\n${TAG(a.h.ctry)} ${TAG(b.h.ctry)} #dovolena #zajezd #lastminute #cestovani`;
    cover = 1.5;
  }
  const segs = [];
  for (let i = 0; i < scenes.length; i++) { const f = join(t, `s${i}.mp4`); renderScene(scenes[i], f); segs.push(f); }
  const file = join(dir, `${n}.mp4`);
  concat(segs, file, cover);
  const dur = scenes.reduce((s, x) => s + x.dur, 0);
  const o0 = item.o[0];
  const pin = item.kind === 'guess' ? `Správná cena: ${kcs(o0.ppp)} na osobu 🎯 ${o0.h.name}, ${nights(o0.n)}, ${BOARD[o0.board] || ''}. Kdo byl nejblíž? 👀`
    : item.kind === 'ab' ? `Já jsem tým ${item.o[0].ppp <= item.o[1].ppp ? 'A' : 'B'} 🙋 Oba hotely s odkazy najdeš na cervenypomeranc.cz. A ty, A, nebo B? 👇`
    : `Odkaz na hotel najdeš na cervenypomeranc.cz (odkaz v profilu). Cenu hlídáme každé dvě hodiny 🍊 Bral bys? 👇`;
  return { n, pin, kind: item.kind, title, file: `${n}.mp4`, cover: `${n}.jpg`, dur: Math.round(dur), caption, gids: item.o.map((o) => o.h.gid), hotels: item.o.map((o) => `${o.h.name} (${o.h.ctry})`), price: item.o.map((o) => o.ppp) };
}

// ------------------------------------------------------------ poznámky (statický obrázek jako reel)
const DAYNO = Math.floor(Date.parse(TODAY + 'T12:00:00Z') / 864e5);
function dataNote(C) {
  const soon = (o, d) => (Date.parse(o.dep + 'T00:00:00Z') - Date.now()) / 864e5 <= d;
  const perCountry = (list, n) => { const seen = new Set(), r = []; for (const o of list) { if (seen.has(o.h.ctry)) continue; seen.add(o.h.ctry); r.push(o); if (r.length >= n) break; } return r; };
  const EXO = new Set(['Thajsko', 'Maledivy', 'Dominikánská republika', 'Mexiko', 'Zanzibar', 'Kapverdské ostrovy', 'Spojené arabské emiráty', 'Omán', 'Srí Lanka', 'Mauricius', 'Kuba', 'Seychely']);
  const themes = [
    () => ({ t: 'Týden u moře s all inclusive pod 15 000 Kč 🌴', l: perCountry(C.filter((o) => /AI/.test(o.board) && o.n >= 6 && o.n <= 8 && o.ppp < 15000 && soon(o, 75)).sort((a, b) => a.ppp - b.ppp), 7), tags: '#dovolena #allinclusive #lastminute #levnadovolena #zajezd' }),
    () => ({ t: 'Pětihvězdičkové hotely za cenu obyčejné dovolené 💎', l: perCountry(C.filter((o) => o.h.stars >= 5 && o.n >= 6 && o.n <= 8 && soon(o, 120)).sort((a, b) => a.ppp - b.ppp), 7), tags: '#dovolena #luxus #5hvezd #zajezd #cestovani' }),
    () => ({ t: 'Za poslední dny zlevnilo 📉', l: perCountry(C.filter((o) => o.drop >= 1000 && o.dropPct >= 0.05).sort((a, b) => b.drop - a.drop), 7), drop: true, tags: '#dovolena #slevy #lastminute #zajezd #cestovani' }),
    () => ({ t: 'Exotika do 30 000 Kč. Kam to letí nejlevněji ✈️', l: perCountry(C.filter((o) => EXO.has(o.h.ctry) && o.ppp <= 30000 && soon(o, 120)).sort((a, b) => a.ppp - b.ppp), 7), tags: '#exotika #dovolena #thajsko #dubaj #zajezd #cestovani' }),
  ];
  for (let k = 0; k < themes.length; k++) {
    const th = themes[(DAYNO + k) % themes.length]();
    if (th.l.length >= 5) return th;
  }
  return null;
}
async function makeNote(note, n, dir, caption, kind) {
  const t = join(WORK, `n${n}`); await mkdir(t, { recursive: true });
  const img = await png(noteHtml(note), join(t, 'note.png'));
  const file = join(dir, `${n}.mp4`);
  execFileSync(FF, ['-v', 'error', '-y', '-loop', '1', '-framerate', String(FPS), '-t', '9', '-i', img, '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '20', '-movflags', '+faststart', file]);
  execFileSync(FF, ['-v', 'error', '-y', '-i', img, '-q:v', '2', join(dir, `${n}.jpg`)]);
  return { n, kind, title: note.t.replace(/\s*\p{Extended_Pictographic}.*$/u, ''), file: `${n}.mp4`, cover: `${n}.jpg`, dur: 9, caption, gids: note.gids || [] };
}
async function makeNotes(C, start, dir) {
  const out = [];
  const dn = dataNote(C);
  if (dn) {
    const line = (o) => `${FLAG[o.h.ctry] || '🌍'} ${place(o.h)} ${String(o.h.stars).replace('.', ',')}★ – ${kc(o.ppp).replace(/\u00a0/g, ' ')}`;
    const note = { t: dn.t, gids: dn.l.map((o) => o.h.gid), i: dn.l.map((o) => [FLAG[o.h.ctry] || '🌍', `<b>${esc(place(o.h))} ${String(o.h.stars).replace('.', ',')}★ – <u>${kc(o.ppp)}</u>.</b> ${dn.drop ? `Levněji o ${kc(o.drop)}. ` : ''}${nights(o.n)}, ${esc(BOARD[o.board] || 'strava dle nabídky')}, odlet ${dm(o.dep)}`]) };
    note.i[Math.min(2, note.i.length - 1)][1] += '!!!';
    const cap = `${dn.t}\n\n${dn.l.map(line).join('\n')}\n\nCeny na osobu včetně letenky, platí k dnešnímu ránu a hýbou se každý den. Hotely a odkazy najdeš na webu, odkaz v profilu 🍊\n\nNapiš do komentářů, kam letíš ty 👇\n\n${dn.tags}`;
    try { const it = await makeNote(note, start + out.length, dir, cap, 'note-data'); it.pin = 'Všechny hotely z poznámky s odkazy najdeš na cervenypomeranc.cz 🍊 Který bys bral? 👇'; out.push(it); } catch (e) { console.log('poznámka selhala', e.message); }
  }
  const tip = TIPS[DAYNO % TIPS.length];
  const cap = `${tip.t}\n\nUlož si to na později 📌 a napiš do komentářů, co bys přidal ty 👇\n\nKaždý den nová poznámka. Zájezdy, které za svou cenu opravdu stojí, najdeš na webu, odkaz v profilu 🍊\n\n${tip.tags}`;
  try { const it = await makeNote(tip, start + out.length, dir, cap, 'note-tip'); it.pin = 'Co bys přidal ty? Nejlepší tip z komentářů dáme do další poznámky 👇'; out.push(it); } catch (e) { console.log('tip selhal', e.message); }
  return out;
}

// ------------------------------------------------------------ další formáty (knihovna)
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const kcs = (n) => kc(n).replace(/ /g, ' ');
const soonD = (o, d) => (Date.parse(o.dep + 'T00:00:00Z') - Date.now()) / 864e5 <= d;
const perCtry = (list, n) => { const seen = new Set(), r = []; for (const o of list) { if (seen.has(o.h.ctry)) continue; seen.add(o.h.ctry); r.push(o); if (r.length >= n) break; } return r; };
const offerLine = (o) => `${o.h.name} ${stars(o.h.stars)} · ${place(o.h)} · ${nights(o.n)}, ${BOARD[o.board] || ''} · odlet ${dm(o.dep).replace(NB, ' ')} · ${kcs(o.ppp)}`;
const FOOT = 'Zájezdy, které za svou cenu opravdu stojí, vybíráme každý den. Odkaz v profilu 🍊';

async function build(n, dir, kind, title, scenes, caption, cover, gids) {
  const t = join(WORK, `x${n}`); await mkdir(t, { recursive: true });
  const segs = [];
  for (let i = 0; i < scenes.length; i++) { const f = join(t, `s${i}.mp4`); renderScene(scenes[i], f); segs.push(f); }
  const file = join(dir, `${n}.mp4`);
  concat(segs, file, cover);
  return { n, kind, title, file: `${n}.mp4`, cover: `${n}.jpg`, dur: Math.round(scenes.reduce((s, x) => s + x.dur, 0)), caption, gids: gids || [] };
}
const tmp = (n) => { const t = join(WORK, `x${n}`); return { t, P: (name) => join(t, name + '.png') }; };
const countdown = async (P, img) => ({ img, dur: 1.2, blur: true, ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="big">3… 2… 1…</div></div>`, P('cd')), at: 0, fade: 0.1 }] });

// Víc, nebo míň?
async function makeMoreLess(C, used, n, dir, r) {
  const pool = shuffle(C.filter((o) => !used.has(o.h.gid) && o.value >= 0.9 && o.n >= 6 && o.n <= 8), r);
  let pair = null;
  for (const a of pool) { const b = pool.find((x) => x !== a && x.h.ctry === a.h.ctry && Math.abs(x.ppp - a.ppp) / Math.min(x.ppp, a.ppp) > 0.18 && Math.abs(x.ppp - a.ppp) / Math.min(x.ppp, a.ppp) < 0.8); if (b) { pair = [a, b]; break; } }
  if (!pair) throw new Error('bez dvojice');
  const [a, b] = pair; used.add(a.h.gid); used.add(b.h.gid);
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const pa = await photos(a, t, 1), pb = await photos(b, t, 2);
  const more = b.ppp > a.ppp, diff = Math.abs(b.ppp - a.ppp);
  const sc = [
    { img: pa[0], dur: 3.0, zoom: 'in', ov: [{ png: await png(`<div class="gt"></div><div class="top"><span class="chip">Víc, nebo míň?</span><div class="hk s">Tenhle stojí <em>${kc(a.ppp)}</em></div><div class="ln">${esc(a.h.name)} ${stars(a.h.stars)}<br>${esc(place(a.h))} · ${nights(a.n)} · ${esc(BOARD[a.board] || '')}</div></div>`, P('a')), at: 0.1 }] },
    { img: pb[0], dur: 3.2, zoom: 'out', ov: [{ png: await png(`<div class="gt"></div><div class="top"><span class="chip">Víc, nebo míň?</span><div class="hk s">A tenhle?</div><div class="ln">${esc(b.h.name)} ${stars(b.h.stars)}<br>${esc(place(b.h))} · ${nights(b.n)} · ${esc(BOARD[b.board] || '')}</div><div class="cmt">Napiš VÍC, nebo MÍŇ ↓</div></div>`, P('b')), at: 0.1 }] },
    await countdown(P, pb[1]),
    { img: pb[1], dur: 3.6, blur: true, zoom: 'out', ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="verdict ${more ? 'no' : 'ok'}">${more ? 'VÍC' : 'MÍŇ'}</div><div class="pp" style="margin-top:30px">${kc(b.ppp)}</div><div class="sub">o ${kc(diff)} ${more ? 'dráž' : 'levněj'}. Trefil ses?</div></div>${brand()}`, P('c')), at: 0.05, fade: 0.15 }] },
  ];
  const cap = `Víc, nebo míň? 🤔 První hotel stojí ${kcs(a.ppp)}. A ten druhý? Napiš do komentářů VÍC, nebo MÍŇ, než to uvidíš 👇\n\n1) ${offerLine(a)}\n2) ${offerLine(b)}\nCeny na osobu včetně letenky.\n\n${FOOT}\n\n${TAG(a.h.ctry)} #dovolena #zajezd #hra #cestovani`;
  const it = await build(n, dir, 'moreless', 'Víc, nebo míň?', sc, cap, 1.0, [a.h.gid, b.h.gid]);
  it.pin = `Správně: ${more ? 'VÍC' : 'MÍŇ'} 👉 ${b.h.name} stojí ${kcs(b.ppp)}, o ${kcs(diff)} ${more ? 'víc' : 'míň'}. Kdo to trefil? 👀`;
  return it;
}

// Kde to je? (kvíz A/B/C)
const CONFUSE = { 'Egypt': ['Tunisko', 'Omán', 'Spojené arabské emiráty'], 'Turecko': ['Řecko', 'Kypr', 'Bulharsko'], 'Řecko': ['Kypr', 'Turecko', 'Itálie'], 'Kanárské ostrovy': ['Kapverdské ostrovy', 'Řecko', 'Kypr'], 'Thajsko': ['Srí Lanka', 'Maledivy', 'Mauricius'], 'Dominikánská republika': ['Mexiko', 'Kuba', 'Mauricius'], 'Maledivy': ['Seychely', 'Mauricius', 'Zanzibar'], 'Spojené arabské emiráty': ['Omán', 'Egypt', 'Turecko'], 'Kypr': ['Řecko', 'Turecko', 'Malta'], 'Tunisko': ['Egypt', 'Turecko', 'Maroko'], 'Mexiko': ['Dominikánská republika', 'Kuba', 'Kapverdské ostrovy'], 'Zanzibar': ['Maledivy', 'Seychely', 'Mauricius'] };
async function makeWhere(C, used, n, dir, r) {
  const o = pick(C.filter((x) => !used.has(x.h.gid) && CONFUSE[x.h.ctry] && x.value >= 1 && x.photos.length >= 3).sort((a, b) => b.value - a.value).slice(0, 25), r);
  if (!o) throw new Error('bez hotelu');
  used.add(o.h.gid);
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const ph = await photos(o, t, 3);
  const opts = shuffle([o.h.ctry, ...shuffle(CONFUSE[o.h.ctry], r).slice(0, 2)], r);
  const L = ['A', 'B', 'C'], right = L[opts.indexOf(o.h.ctry)];
  const nm = (c) => SHORT_CTRY[c] || c;
  const sc = [
    { img: ph[0], dur: 2.6, zoom: 'in', ov: [{ png: await png(`<div class="gt"></div><div class="top"><span class="chip">Hádej, kde to je</span><div class="hk">Ve které zemi je tenhle hotel?</div></div>`, P('a')), at: 0.1 }] },
    { img: ph[1], dur: 3.6, zoom: 'out', ov: [{ png: await png(`<div class="gb"></div><div class="low">${opts.map((c, i) => `<div class="opt"><span>${L[i]}</span>${FLAG[c] || ''} ${esc(nm(c))}</div>`).join('')}<div class="cmt">Napiš A, B, nebo C ↓</div></div>`, P('b')), at: 0.1 }] },
    await countdown(P, ph[2]),
    { img: ph[2], dur: 3.8, zoom: 'in', ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="hint">Správně je ${right}</div><div class="big" style="font-size:150px">${FLAG[o.h.ctry] || ''} ${esc(nm(o.h.ctry))}</div><div class="sub">${esc(o.h.name)} ${stars(o.h.stars)}<br>${nights(o.n)} · ${esc(BOARD[o.board] || '')} · ${kc(o.ppp)}</div></div>${brand()}`, P('c')), at: 0.05, fade: 0.15 }] },
  ];
  const cap = `Hádej, kde to je 🌍 A) ${nm(opts[0])}, B) ${nm(opts[1])}, nebo C) ${nm(opts[2])}? Napiš písmenko do komentářů, odpověď je na konci videa 👇\n\n${FOOT}\n\n#hadej #kviz #dovolena #cestovani #zajezd`;
  const it = await build(n, dir, 'where', 'Kde to je?', sc, cap, 1.0, [o.h.gid]);
  it.pin = `Správně je ${right}) ${nm(o.h.ctry)} ${FLAG[o.h.ctry] || ''} Hotel ${o.h.name}, ${nights(o.n)} za ${kcs(o.ppp)}. Kdo to věděl hned? 👇`;
  return it;
}

// Kam za X Kč / Výběr dne (pět tipů za sebou)
async function makeList(kind, hook, chip, list, ask, capHead, tags, n, dir) {
  if (list.length < 4) throw new Error('málo nabídek');
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const ph = [];
  for (const o of list) ph.push((await photos(o, t, 1))[0]);
  const sc = [{ img: ph[0], dur: 2.4, zoom: 'in', blur: true, ov: [{ png: await png(`<div class="dim"></div><div class="mid"><span class="chip">${esc(chip)}</span><div class="hk">${hook}</div></div>`, P('h')), at: 0.05 }] }];
  for (const [i, o] of list.entries()) sc.push({ img: ph[i], dur: 2.2, zoom: i % 2 ? 'out' : 'in', ov: [{ png: await png(`<div class="num">${i + 1}/${list.length}</div><div class="gb"></div><div class="low"><span class="chip w">${FLAG[o.h.ctry] || ''} ${esc(place(o.h))}</span><div class="nm">${esc(o.h.name)}</div><div class="st">${stars(o.h.stars)}</div><div class="pp" style="font-size:120px;margin-top:14px">${kc(o.ppp)}</div><div class="ln" style="margin-top:8px">${nights(o.n)} · ${esc(BOARD[o.board] || '')} · odlet ${dm(o.dep)}</div></div>`, P('s' + i)), at: 0.05, fade: 0.2 }] });
  sc.push({ img: ph[0], dur: 3.0, blur: true, ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="hk">${ask}</div><div class="cmt">Napiš číslo 1–${list.length} ↓</div><div class="sub">Ulož si to, ať to máš 📌</div></div>${brand()}`, P('e')), at: 0.05 }] });
  const cap = `${capHead}\n\n${list.map((o, i) => `${i + 1}) ${offerLine(o)}`).join('\n')}\nCeny na osobu včetně letenky, platí k dnešnímu ránu.\n\nKterý bys vzal? Napiš číslo do komentářů 👇 A ulož si to, ať to máš 📌\n\n${FOOT}\n\n${tags}`;
  const lit = await build(n, dir, kind, hook.replace(/<[^>]+>/g, '').replace(/ /g, ' '), sc, cap, 1.0, list.map((o) => o.h.gid));
  lit.pin = 'Všech pět s odkazy a aktuální cenou najdeš na cervenypomeranc.cz 🍊 Pošli to tomu, s kým letíš 📩';
  return lit;
}
async function makeBudget(C, used, n, dir) {
  const B = [10000, 15000, 20000, 30000][DAYNO % 4];
  const list = perCtry(C.filter((o) => !used.has(o.h.gid) && o.ppp <= B && o.n >= 6 && o.n <= 8 && soonD(o, 120)).sort((a, b) => b.value - a.value), 5);
  list.forEach((o) => used.add(o.h.gid));
  return makeList('budget', `Kam k moři za <em>${kc(B)}</em>?`, 'Ulož si to', list, 'Kterou bys vzal?', `Kam k moři za ${kcs(B)}? 🌴 Pět tipů, které za tu cenu opravdu stojí:`, '#dovolena #levnadovolena #lastminute #zajezd #cestovani', n, dir);
}
async function makeTheme(C, used, n, dir) {
  const free = C.filter((o) => !used.has(o.h.gid));
  const themes = [
    () => ({ hook: 'Odlet do <em>týdne</em>. Kam ještě stihneš?', chip: 'Last minute', l: perCtry(free.filter((o) => soonD(o, 8)).sort((a, b) => a.ppp - b.ppp), 5), head: 'Odlet do týdne ✈️ Kam to ještě stihneš a za kolik:', tags: '#lastminute #dovolena #zajezd #cestovani' }),
    () => ({ hook: 'Pět hvězd za cenu <em>obyčejné</em> dovolené', chip: '5★ levně', l: perCtry(free.filter((o) => o.h.stars >= 5 && o.n >= 6 && o.n <= 8 && soonD(o, 150)).sort((a, b) => a.ppp - b.ppp), 5), head: 'Pět hvězd za cenu obyčejné dovolené 💎', tags: '#luxus #5hvezd #dovolena #zajezd' }),
    () => ({ hook: 'Hotely, které hosté <em>milují</em>', chip: 'Hodnocení 9+', l: perCtry(free.filter((o) => o.h.rating >= 9 && o.h.reviews >= 50 && o.n >= 6 && o.n <= 8).sort((a, b) => a.ppp - b.ppp), 5), head: 'Hotely, které hosté milují ❤️ Hodnocení 9 a víc z desítek recenzí:', tags: '#hotel #dovolena #zajezd #cestovani' }),
  ];
  for (let k = 0; k < themes.length; k++) {
    const th = themes[(DAYNO + k) % themes.length]();
    if (th.l.length >= 4) { th.l.forEach((o) => used.add(o.h.gid)); return makeList('theme', th.hook, th.chip, th.l, 'Kterou bys vzal?', th.head, th.tags, n, dir); }
  }
  throw new Error('bez tématu');
}

// Pravda, nebo mýtus?
async function makeMyth(C, used, n, dir, r) {
  const m = MYTHS[DAYNO % MYTHS.length];
  const bgPool = C.filter((o) => (m.c ? o.h.ctry === m.c : true) && o.value >= 1).sort((a, b) => b.value - a.value).slice(0, 20);
  const o = pick(bgPool.length ? bgPool : C.slice(0, 20), r);
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const ph = await photos(o, t, 2);
  const sc = [
    { img: ph[0], dur: 3.6, zoom: 'in', ov: [{ png: await png(`<div class="dim"></div><div class="mid"><span class="chip">Pravda, nebo mýtus?</span><div class="hk s">„${esc(m.s)}“</div></div>`, P('a')), at: 0.1 }] },
    { img: ph[1], dur: 2.4, zoom: 'out', ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="ln" style="font-size:52px">„${esc(m.s)}“</div><div class="cmt">Napiš P, nebo M ↓</div></div>`, P('b')), at: 0.05 }] },
    await countdown(P, ph[1]),
    { img: ph[0], dur: 4.2, blur: true, ov: [{ png: await png(`<div class="dim"></div><div class="mid"><div class="verdict ${m.v ? 'ok' : 'no'}">${m.v ? 'PRAVDA' : 'MÝTUS'}</div><div class="sub" style="font-size:52px">${esc(m.e)}</div></div>${brand()}`, P('c')), at: 0.05, fade: 0.15 }] },
  ];
  const cap = `Pravda, nebo mýtus? 🤔\n„${m.s}“\n\nNapiš do komentářů P, nebo M. Odpověď je na konci videa 👇\n\n${FOOT}\n\n#pravdanebomytus #cestovani #dovolena #zajimavosti`;
  const it = await build(n, dir, 'myth', 'Pravda, nebo mýtus?', sc, cap, 0.8, []);
  it.pin = `${m.v ? 'PRAVDA ✅' : 'MÝTUS ❌'} ${m.e} Věděl jsi to? 👇`;
  return it;
}

// Hádej zemi podle tří nápověd
async function makeHints(C, used, n, dir, r) {
  const list = HINTS.filter((x) => C.some((o) => o.h.ctry === x.c));
  const x = (list.length ? list : HINTS)[DAYNO % (list.length || HINTS.length)];
  const there = C.filter((o) => o.h.ctry === x.c && o.n >= 6 && o.n <= 8).sort((a, b) => a.ppp - b.ppp);
  const o = there.find((q) => !used.has(q.h.gid)) || there[0] || pick(C.slice(0, 30), r);
  if (o && o.h.ctry === x.c) used.add(o.h.gid);
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const ph = await photos(o, t, 2);
  const hint = (i) => `<div class="dim"></div><div class="mid"><div class="hint">Nápověda ${i + 1}/3</div><div class="hk s">${esc(x.h[i])}</div>${i === 2 ? '<div class="cmt">Kolikátá ti stačila? ↓</div>' : ''}</div>`;
  const nm = SHORT_CTRY[x.c] || x.c, isThere = o.h.ctry === x.c;
  const sc = [
    { img: ph[0], dur: 2.2, blur: true, ov: [{ png: await png(`<div class="dim"></div><div class="mid"><span class="chip">Hádej zemi</span><div class="hk">Poznáš ji na první nápovědu?</div></div>`, P('a')), at: 0.05 }] },
    { img: ph[0], dur: 2.8, blur: true, ov: [{ png: await png(hint(0), P('h0')), at: 0.05 }] },
    { img: ph[1], dur: 2.8, blur: true, ov: [{ png: await png(hint(1), P('h1')), at: 0.05 }] },
    { img: ph[1], dur: 2.8, blur: true, ov: [{ png: await png(hint(2), P('h2')), at: 0.05 }] },
    { img: ph[0], dur: 3.8, zoom: 'in', ov: [{ png: await png(`<div class="gt"></div><div class="gb"></div><div class="top"><div class="big" style="font-size:150px">${FLAG[x.c] || ''} ${esc(nm)}</div>${isThere ? `<div class="sub">Týden tady teď od <b>${kc(o.ppp)}</b> na osobu</div>` : ''}</div>${brand()}`, P('r')), at: 0.05, fade: 0.15 }] },
  ];
  const cap = `Hádej zemi 🌍 Kolikátá nápověda ti stačila? Napiš do komentářů 👇\n\n1) ${x.h[0]}\n2) ${x.h[1]}\n3) ${x.h[2]}\n${isThere ? `\nTýden tam teď seženeš od ${kcs(o.ppp)} na osobu (${o.h.name} ${stars(o.h.stars)}).\n` : ''}\n${FOOT}\n\n${TAG(x.c)} #hadej #kviz #dovolena #cestovani`;
  const it = await build(n, dir, 'hints', 'Hádej zemi', sc, cap, 0.8, isThere ? [o.h.gid] : []);
  it.pin = `Je to ${nm} ${FLAG[x.c] || ''}${isThere ? ` Týden tam teď od ${kcs(o.ppp)} na osobu.` : ''} Kolikátá nápověda ti stačila? 👇`;
  return it;
}

// Názor dne (anketa A/B v komentářích)
async function makeOpinion(C, used, n, dir, r) {
  const q = OPINIONS[DAYNO % OPINIONS.length];
  const pool = C.filter((o) => o.value >= 1).sort((a, b) => b.value - a.value).slice(0, 40);
  const a = pick(pool, r), b = pick(pool.filter((x) => x.h.ctry !== a.h.ctry), r) || pick(pool, r);
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const pa = await photos(a, t, 1), pb = await photos(b, t, 1);
  const sc = [
    { split: [pa[0], pb[0]], dur: 5.5, ov: [{ png: await png(`<div class="half"><div class="ab">A</div><div class="px" style="font-size:72px;background:rgba(0,0,0,.6);padding:14px 26px;border-radius:18px">${esc(q.a)}</div></div><div class="half b"><div class="ab">B</div><div class="px" style="font-size:72px;background:rgba(0,0,0,.6);padding:14px 26px;border-radius:18px">${esc(q.b)}</div></div><div class="split"></div><div class="mid" style="top:960px"><div class="hk" style="text-align:center;font-size:84px;background:#111;padding:26px 30px;border-radius:26px">${esc(q.q)}</div></div>`, P('a')), at: 0.1, fade: 0.2 }] },
    { split: [pa[0], pb[0]], dur: 3.5, ov: [{ png: await png(`<div class="half"><div class="ab">A</div><div class="px" style="font-size:72px;background:rgba(0,0,0,.6);padding:14px 26px;border-radius:18px">${esc(q.a)}</div></div><div class="half b"><div class="ab">B</div><div class="px" style="font-size:72px;background:rgba(0,0,0,.6);padding:14px 26px;border-radius:18px">${esc(q.b)}</div></div><div class="split"></div><div class="mid" style="top:960px;text-align:center"><div class="cmt" style="margin:0;font-size:58px">Napiš A, nebo B ↓</div></div>`, P('b')), at: 0.05 }] },
  ];
  const cap = `${q.q} 🤔\nA) ${q.a}\nB) ${q.b}\n\nNapiš do komentářů A, nebo B. A pošli to tomu, kdo to má jinak než ty 😄\n\n${FOOT}\n\n#dovolena #cestovani #anketa #zajezd`;
  const it = await build(n, dir, 'opinion', 'Názor dne', sc, cap, 1.0, []);
  it.pin = `Já jsem tým ${r() < 0.5 ? 'A' : 'B'} 🙋 Napiš proč ty to máš jinak 👇`;
  return it;
}

// ------------------------------------------------------------ hlasité formáty (plakát, pecky)
const UP = (c) => (SHORT_CTRY[c] || c).toUpperCase();
const dstSize = (t) => (t.length <= 7 ? 170 : t.length <= 10 ? 136 : t.length <= 13 ? 112 : 92);
const BSHORT = { AI: 'All inclusive', UAI: 'Ultra all incl.', HB: 'Polopenze', BB: 'Snídaně', FB: 'Plná penze', RO: 'Bez stravy' };
const range = (o) => { const d = new Date(o.dep + 'T12:00:00Z'), e = new Date(d.getTime() + o.n * 864e5); return d.getUTCMonth() === e.getUTCMonth() ? `${d.getUTCDate()}.–${e.getUTCDate()}. ${e.getUTCMonth() + 1}.` : `${d.getUTCDate()}. ${d.getUTCMonth() + 1}.–${e.getUTCDate()}. ${e.getUTCMonth() + 1}.`; };
const priceHtml = (o, delay) => `<div class="prc A" style="animation:slam .55s ${delay}s both, pulse 1s ${delay + 1.1}s infinite"><div class="za" style="display:block;margin:0 0 -6px 10px">ZA</div><b>${Math.round(o.ppp).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NB)}<span style="font-size:110px;letter-spacing:-2px">${NB}Kč</span></b><div class="pp2">na osobu · letenka v ceně</div></div>`;

async function makePoster(o, kind, n, dir) {
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const ph = await photos(o, t, 1);
  const C0 = UP(o.h.ctry);
  const stampTxt = kind === 'drop' ? `ZLEVNILO O ${kc(o.drop)}` : kind === 'lux' ? 'LUXUS VE SLEVĚ' : 'PECKA DNE 🔥';
  const ics = [['✈️', `Letecky z ${AIR[o.air] || o.air}`], ['🍹', BSHORT[o.board] || 'Strava dle nabídky'], ['📅', range(o)], ['🏨', `Hotel ${Math.round(o.h.stars)}★`]];
  const html = `<div class="vig A" style="animation:fadeIn .3s both"></div>
    <div class="stp A" style="animation:stamp .45s .15s both, shake 1.4s 1.4s infinite">${esc(stampTxt)}</div>
    <div class="dst A" style="font-size:${dstSize(C0)}px;animation:slideL .5s 0s both">${esc(C0)}</div>
    ${priceHtml(o, 0.55)}
    <div class="ics">${ics.map(([e, x], i) => `<div class="ic A" style="animation:pop .35s ${(1.25 + i * 0.18).toFixed(2)}s both">${e}${esc(x)}</div>`).join('')}</div>
    <div class="hn A" style="animation:fadeIn .4s 2.0s both">${esc(o.h.name)} <span>${stars(Math.round(o.h.stars))}</span><br><small style="font-size:38px;opacity:.9">${esc(place(o.h))} · ${nights(o.n)}</small></div>
    <div class="cta A" style="animation:pop .4s 2.3s both, blink 1s 2.9s infinite">👉 ODKAZ NA NABÍDKU V PROFILU</div>`;
  const seq = await frames(html, 7.5, join(t, 'f'));
  const sc = [{ img: ph[0], dur: 7.5, zoom: 'in', ov: [{ seq }] }];
  const cap = `${SHORT_CTRY[o.h.ctry] || o.h.ctry} za ${kcs(o.ppp)} na osobu 🔥${kind === 'drop' ? ` Zlevnilo o ${kcs(o.drop)}!` : ''}\n\n🏨 ${o.h.name} ${stars(Math.round(o.h.stars))} · ${place(o.h)}\n✈️ letecky z ${AIR[o.air] || o.air} · 📅 ${range(o).replace(/ /g, ' ')} · ${nights(o.n)}\n🍹 ${BOARD[o.board] || 'strava dle nabídky'}\n\nNapiš BERU, jestli bys jel 👇 A pošli to tomu, s kým bys jel 📩\nOdkaz na nabídku najdeš na cervenypomeranc.cz (odkaz v profilu) 🍊\n\n${TAG(o.h.ctry)} #dovolena #lastminute #zajezd #levnadovolena`;
  const it = await build(n, dir, kind === 'drop' ? 'poster-drop' : 'poster', kind === 'drop' ? 'Plakát – zlevnilo' : 'Plakát dne', sc, cap, 3.0, [o.h.gid]);
  it.pin = `Nabídka s odkazem: cervenypomeranc.cz → ${o.h.name} 🍊 Cenu hlídáme každé dvě hodiny, kdyby se změnila, dáme vědět v příběhu.`;
  return it;
}

function peckyList(C, used) {
  const free = C.filter((o) => !used.has(o.h.gid) && o.n >= 5 && o.n <= 10);
  const EXO = new Set(['Thajsko', 'Maledivy', 'Dominikánská republika', 'Mexiko', 'Zanzibar', 'Kapverdské ostrovy', 'Spojené arabské emiráty', 'Omán', 'Srí Lanka', 'Mauricius', 'Kuba', 'Seychely']);
  const th = [
    { t: 'U moře s all inclusive do 15 000', l: () => free.filter((o) => /AI/.test(o.board) && o.ppp <= 15000 && soonD(o, 90)).sort((a, b) => b.value - a.value) },
    { t: 'Pět hvězd za cenu čtyř', l: () => free.filter((o) => o.h.stars >= 5 && o.ppp <= 35000 && soonD(o, 150)).sort((a, b) => a.ppp - b.ppp) },
    { t: 'Odlet do týdne', l: () => free.filter((o) => soonD(o, 8)).sort((a, b) => b.value - a.value) },
    { t: 'Exotika do 30 000', l: () => free.filter((o) => EXO.has(o.h.ctry) && o.ppp <= 30000 && soonD(o, 150)).sort((a, b) => a.ppp - b.ppp) },
    { t: 'Hotely, které hosté milují', l: () => free.filter((o) => o.h.rating >= 9 && o.h.reviews >= 50).sort((a, b) => a.ppp - b.ppp) },
  ];
  for (let k = 0; k < th.length; k++) { const x = th[(DAYNO + k) % th.length]; const l = perCtry(x.l(), 6); if (l.length >= 5) { l.forEach((o) => used.add(o.h.gid)); return { t: x.t, l }; } }
  return null;
}
async function makePecky(C, used, n, dir) {
  const P0 = peckyList(C, used); if (!P0) throw new Error('málo pecek');
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const L = P0.l, N = L.length, ph = [];
  for (const o of L) ph.push((await photos(o, t, 1))[0]);
  const sc = [];
  const intro = `<div class="vig"></div><div class="boom A" style="left:600px;top:230px;animation:pop .35s .1s both">WOW!</div>
    <div class="bub A" style="left:60px;right:120px;top:640px;animation:slam .5s .35s both">To jsou dneska pecky! 🔥</div>
    <div class="dst A" style="top:920px;font-size:96px;animation:slideL .45s .9s both">${esc(P0.t)}</div>`;
  sc.push({ img: ph[0], dur: 2.2, blur: true, ov: [{ seq: await frames(intro, 2.2, join(t, 'fi')) }] });
  const ST = ['WOW!', 'TOP!', 'OMG!', 'BOMBA!'];
  for (const [i, o] of L.entries()) {
    const C0 = UP(o.h.ctry);
    const html = `<div class="vig"></div><div class="cnt A" style="animation:pop .3s 0s both">${i + 1}/${N}</div>
      <div class="dst A" style="top:300px;font-size:${dstSize(C0)}px;animation:slideL .4s .05s both">${esc(C0)}</div>
      ${priceHtml(o, 0.35)}
      <div class="hn A" style="top:900px;animation:fadeIn .3s .8s both">${esc(o.h.name)} <span>${stars(Math.round(o.h.stars))}</span><br><small style="font-size:38px;opacity:.95">${nights(o.n)} · ${esc(BSHORT[o.board] || '')} · z ${AIR[o.air] || o.air} · ${range(o)}</small></div>
      ${i % 2 ? `<div class="boom A" style="width:260px;height:260px;font-size:70px;right:40px;top:1130px;animation:pop .3s .9s both">${ST[(i >> 1) % ST.length]}</div>` : ''}`;
    sc.push({ img: ph[i], dur: 2.1, zoom: i % 2 ? 'out' : 'in', ov: [{ seq: await frames(html, 2.1, join(t, 'f' + i)) }] });
  }
  const outro = `<div class="vig"></div><div class="bub A" style="left:60px;right:160px;top:420px;animation:slam .5s .1s both">Který bereš? 😍</div>
    <div class="cta A" style="top:760px;animation:pop .4s .6s both, blink 1s 1.2s infinite">Napiš číslo 1–${N} 👇</div>
    <div class="hn A" style="top:1000px;text-align:center;animation:fadeIn .4s 1s both">Všech ${N} s odkazem na<br><span>cervenypomeranc.cz</span></div>`;
  sc.push({ img: ph[0], dur: 2.6, blur: true, ov: [{ seq: await frames(outro, 2.6, join(t, 'fo')) }] });
  const cap = `To jsou dneska pecky! 🔥 ${P0.t}:\n\n${L.map((o, i) => `${i + 1}) ${FLAG[o.h.ctry] || ''} ${offerLine(o)}`).join('\n')}\nCeny na osobu včetně letenky.\n\nKterý bereš? Napiš číslo do komentářů 👇 A pošli to tomu, s kým letíš 📩\nVšechny s odkazem najdeš na cervenypomeranc.cz (odkaz v profilu) 🍊\n\n#lastminute #dovolena #zajezd #levnadovolena #cestovani`;
  const it = await build(n, dir, 'pecky', 'Pecky dne', sc, cap, 3.0, L.map((o) => o.h.gid));
  it.pin = `Všech ${N} s odkazem a aktuální cenou najdeš na cervenypomeranc.cz 🍊 Já bych bral číslo ${1 + (DAYNO % N)}. A ty? 👇`;
  return it;
}

// ------------------------------------------------------------ zvukové efekty (syntetizované, bez licencí)
const SFX = {
  thud: "0.95*sin(2*PI*(48+40*exp(-18*t))*t)*exp(-7*t)+0.45*(random(0)-0.5)*exp(-28*t)",
  whoosh: "0.5*(random(0)*2-1)*pow(sin(PI*t/0.32),2)",
  ding: "0.32*sin(2*PI*1318*t)*exp(-5*t)+0.2*sin(2*PI*1976*t)*exp(-7*t)+0.12*sin(2*PI*2637*t)*exp(-9*t)",
  pop: "0.6*sin(2*PI*(900-700*t*8)*t)*exp(-30*t)",
};
const SFXLEN = { thud: 0.7, whoosh: 0.32, ding: 1.2, pop: 0.12 };
function addSfx(file, events, dur) {
  const args = ['-v', 'error', '-y', '-i', file];
  let f = '';
  events.forEach((e, i) => {
    args.push('-f', 'lavfi', '-i', `aevalsrc=exprs='${SFX[e.k]}':s=44100:d=${SFXLEN[e.k]}`);
    const filt = e.k === 'whoosh' ? 'bandpass=f=1800:width_type=o:w=2,' : e.k === 'thud' ? 'lowpass=f=900,' : '';
    f += `[${i + 1}:a]${filt}volume=${e.v ?? 1},adelay=${Math.round(e.t * 1000)}|${Math.round(e.t * 1000)}[a${i}];`;
  });
  f += events.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${events.length}:normalize=0,apad=whole_dur=${dur},atrim=0:${dur}[a]`;
  const out = file.replace(/\.mp4$/, '.sfx.mp4');
  args.push('-filter_complex', f, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-t', String(dur), '-movflags', '+faststart', out);
  execFileSync(FF, args);
  require('node:fs').renameSync(out, file);
}

// Pomeranč úvod: pomeranč dopadne (bouchnutí), pak nabídky s největší slevou, výzva
async function makeIntro(C, used, n, dir) {
  const L = perCtry(C.filter((o) => !used.has(o.h.gid) && o.n >= 5 && o.n <= 10 && soonD(o, 60) && (o.disc >= 10 || o.dropPct >= 0.06))
    .sort((a, b) => (b.disc + b.dropPct * 100) - (a.disc + a.dropPct * 100)), 4);
  if (L.length < 3) throw new Error('málo slev');
  L.forEach((o) => used.add(o.h.gid));
  const { t, P } = tmp(n); await mkdir(t, { recursive: true });
  const ph = []; for (const o of L) ph.push((await photos(o, t, 1))[0]);
  const black = join(t, 'black.png');
  execFileSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}`, '-frames:v', '1', black]);
  const sc = [];
  // 0–1.5 s: pomeranč padá, dopad v 0,45 s, záblesk, otřes, nápis
  const intro = `<style>
    @keyframes fall{0%{transform:translateY(-120%) scale(1.25)}100%{transform:translateY(0) scale(1.25)}}
    @keyframes hit{0%{transform:scale(1.25) translate(0,0)}15%{transform:scale(1.32) translate(-14px,10px)}30%{transform:scale(1.28) translate(12px,-8px)}45%{transform:scale(1.3) translate(-8px,6px)}100%{transform:scale(1.2) translate(0,0)}}
    @keyframes flash{0%{opacity:.85}100%{opacity:0}}
  </style>
  <div style="position:absolute;inset:0;background:#120b06;overflow:hidden">
    <img src="/as/pomeranc.jpg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:fall .45s cubic-bezier(.55,0,1,.45) both, hit .7s .45s ease-out both">
    <div style="position:absolute;inset:0;background:#fff;opacity:0;animation:flash .35s .45s ease-out forwards"></div>
    <div class="vig"></div>
    <div class="stp A" style="top:220px;animation:stamp .4s .6s both">DNEŠNÍ PECKY 🔥</div>
    <div class="dst A" style="top:1080px;font-size:132px;animation:slam .5s .75s both">K MOŘI SE JEDE <span style="color:#ffd23f">TEĎ</span></div>
  </div>`;
  sc.push({ img: black, dur: 1.5, ov: [{ seq: await frames(intro, 1.5, join(t, 'fi')) }] });
  const N = L.length;
  for (const [i, o] of L.entries()) {
    const C0 = UP(o.h.ctry), off = o.disc >= 10 ? `−${Math.round(o.disc)} %` : `−${kc(o.drop)}`;
    const html = `<div class="vig"></div><div class="cnt A" style="animation:pop .25s 0s both">${i + 1}/${N}</div>
      <div class="stp A" style="animation:stamp .35s .05s both">SLEVA ${off}</div>
      <div class="dst A" style="top:330px;font-size:${dstSize(C0)}px;animation:slideL .35s .05s both">${esc(C0)}</div>
      ${priceHtml(o, 0.3)}
      ${o.drop >= 1000 ? `<div class="pp2 A" style="position:absolute;left:58px;top:830px;font-size:46px;text-decoration:line-through;text-decoration-color:#ff5a3c;text-decoration-thickness:5px;opacity:.85;animation:fadeIn .3s .6s both">${kc(Math.max(...o.hist))}</div>` : ''}
      <div class="hn A" style="top:920px;animation:fadeIn .3s .65s both">${esc(o.h.name)} <span>${stars(Math.round(o.h.stars))}</span><br><small style="font-size:38px;opacity:.95">${nights(o.n)} · ${esc(BSHORT[o.board] || '')} · z ${AIR[o.air] || o.air} · ${range(o)}</small></div>`;
    sc.push({ img: ph[i], dur: 2.2, zoom: i % 2 ? 'out' : 'in', ov: [{ seq: await frames(html, 2.2, join(t, 'f' + i)) }] });
  }
  const outro = `<div class="vig"></div>
    <div class="bub A" style="left:60px;right:120px;top:300px;animation:slam .45s .05s both">Ceny dneška. Zítra můžou být pryč. ⏰</div>
    <div class="cta A" style="top:700px;font-size:60px;animation:pop .35s .45s both, blink .8s 1s infinite">👉 KLIKNI NA ODKAZ V PROFILU</div>
    <div class="hn A" style="top:930px;text-align:center;animation:fadeIn .3s .7s both">Všechny pecky na<br><span>cervenypomeranc.cz</span><br><small style="font-size:40px">Ulož si to 📌 a pošli tomu, s kým jedeš</small></div>`;
  sc.push({ img: ph[0], dur: 1.9, blur: true, ov: [{ seq: await frames(outro, 1.9, join(t, 'fo')) }] });
  const cap = `K moři se dá jet TEĎ 🌴 Tohle jsou dnešní pecky s největší slevou:\n\n${L.map((o, i) => `${i + 1}) ${FLAG[o.h.ctry] || ''} ${offerLine(o)}${o.disc >= 10 ? ` (sleva ${Math.round(o.disc)} %)` : o.drop >= 1000 ? ` (zlevnilo o ${kcs(o.drop)})` : ''}`).join('\n')}\nCeny na osobu včetně letenky, platí k dnešku.\n\n👉 Klikni na odkaz v profilu, všechny najdeš na cervenypomeranc.cz 🍊\nKterou bereš? Napiš číslo 👇 A pošli to tomu, s kým jedeš 📩\n\n#dovolena #lastminute #zajezd #levnadovolena #more #cestovani`;
  const it = await build(n, dir, 'intro', 'Pomeranč – pecky se slevou', sc, cap, 2.0, L.map((o) => o.h.gid));
  // zvuky: dopad pomeranče, švihy mezi nabídkami, cinknutí u výzvy
  const ev = [{ k: 'whoosh', t: 0.1, v: 0.5 }, { k: 'thud', t: 0.45, v: 1.2 }, { k: 'pop', t: 0.65 }];
  L.forEach((_, i) => { const s0 = 1.5 + i * 2.2; ev.push({ k: 'whoosh', t: Math.max(0, s0 - 0.12), v: 0.7 }, { k: 'pop', t: s0 + 0.3, v: 0.8 }); });
  ev.push({ k: 'whoosh', t: 1.5 + N * 2.2 - 0.12, v: 0.7 }, { k: 'ding', t: 1.5 + N * 2.2 + 0.45, v: 1 });
  addSfx(join(dir, `${n}.mp4`), ev, sc.reduce((x, y) => x + y.dur, 0));
  it.pin = `Všechny pecky s odkazem a aktuální cenou najdeš na cervenypomeranc.cz 🍊 Cenu hlídáme každé dvě hodiny.`;
  return it;
}

// Luxus ve slevě – hutný statický obrázek 1080×1350 (+ verze na výšku pro reels/příběh)
async function makeLux(C, used, n, dir) {
  const two = (o) => o.ppp * 2, old2 = (o) => (o.ppp * 2) / (1 - o.disc / 100);
  const pool = C.filter((o) => o.h.stars >= 5 && o.disc >= 20 && o.disc <= 50 && two(o) >= 60000 && soonD(o, 200)).sort((a, b) => (old2(b) - two(b)) - (old2(a) - two(a)));
  const L = [], per = {};
  for (const o of pool) { if (used.has(o.h.gid) || (per[o.h.ctry] || 0) >= 2) continue; per[o.h.ctry] = (per[o.h.ctry] || 0) + 1; L.push(o); if (L.length >= 4) break; }
  if (L.length < 3) throw new Error('málo luxusu');
  L.forEach((o) => used.add(o.h.gid));
  const { t } = tmp(n); await mkdir(t, { recursive: true });
  const thumbs = [];
  for (const o of L) { const f = (await photos(o, t, 1))[0]; thumbs.push('data:image/jpeg;base64,' + (await readFile(f)).toString('base64')); }
  const k = (v) => Math.round(v / 1000) * 1000;
  const rows = L.map((o, i) => `<div style="display:flex;gap:22px;align-items:center;background:rgba(255,255,255,.04);border:1px solid rgba(212,175,55,.35);border-radius:22px;padding:18px;margin-bottom:20px">
      <div style="flex:none;width:210px;height:170px;border-radius:14px;background:url(${thumbs[i]}) center/cover"></div>
      <div style="flex:1;min-width:0">
        <div style="font:800 30px Manrope,sans-serif;color:#d4af37;letter-spacing:1px">${FLAG[o.h.ctry] || ''} ${esc(place(o.h)).toUpperCase()}</div>
        <div style="font:800 34px/1.15 Manrope,sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.h.name)} <span style="color:#d4af37">★★★★★</span></div>
        <div style="font:700 26px Manrope,sans-serif;color:rgba(255,255,255,.7);margin-top:2px">${nights(o.n)} · ${esc(BSHORT[o.board] || '')} · ${range(o)}</div>
        <div style="display:flex;align-items:baseline;gap:16px;margin-top:6px">
          <span style="font:700 32px Manrope,sans-serif;color:rgba(255,255,255,.55);text-decoration:line-through;text-decoration-color:#e5261b;text-decoration-thickness:4px">${kc(k(old2(o)))}</span>
          <span style="font:800 52px 'Bricolage Grotesque',sans-serif;color:#fff">${kc(two(o))}</span>
        </div>
      </div>
      <div style="flex:none;width:118px;height:118px;border-radius:50%;background:#e5261b;color:#fff;display:flex;align-items:center;justify-content:center;font:800 38px 'Bricolage Grotesque',sans-serif;transform:rotate(-10deg);border:4px solid #fff">−${Math.round(o.disc)}%</div>
    </div>`).join('');
  const html = `<div style="position:absolute;left:0;top:0;width:1080px;height:1350px;background:radial-gradient(ellipse at 50% 0,#2a2114,#0b0906 60%);padding:56px 48px 40px;font-family:Manrope,sans-serif">
    <div style="font:800 30px Manrope,sans-serif;letter-spacing:8px;color:#d4af37">💎 LUXUS VE SLEVĚ</div>
    <div style="font:800 96px/.95 'Bricolage Grotesque',sans-serif;color:#fff;letter-spacing:-3px;margin:10px 0 8px">Pět hvězd <span style="color:#d4af37">až −${Math.round(Math.max(...L.map((o) => o.disc)))} %</span></div>
    <div style="font:700 30px Manrope,sans-serif;color:rgba(255,255,255,.75);margin-bottom:26px">Ceny pro dva včetně letenky. Dnešní slevy cestovek.</div>
    ${rows}
    <div style="position:absolute;left:48px;right:48px;bottom:36px;display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(212,175,55,.4);padding-top:20px">
      <div style="font:800 34px Manrope,sans-serif;color:#fff">👉 Všechny na <span style="color:#d4af37">cervenypomeranc.cz</span></div>
      <div style="font:800 28px Manrope,sans-serif;color:#0b0906;background:#d4af37;padding:12px 20px;border-radius:12px">Odkaz v profilu</div>
    </div></div>`;
  const page = await openPage(html);
  await page.setViewportSize({ width: 1080, height: 1350 });
  const img = join(dir, `${n}.jpg`);
  const pngf = join(t, 'lux.png');
  await page.screenshot({ path: pngf }); await page.close();
  execFileSync(FF, ['-v', 'error', '-y', '-i', pngf, '-q:v', '2', img]);
  // verze na výšku: obrázek uprostřed na rozmazaném pozadí, 9 s
  execFileSync(FF, ['-v', 'error', '-y', '-loop', '1', '-framerate', String(FPS), '-t', '9', '-i', pngf, '-filter_complex', `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:2,eq=brightness=-0.25[bg];[0:v]scale=${W}:-2[fg];[bg][fg]overlay=0:(H-h)/2,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '20', '-movflags', '+faststart', join(dir, `${n}.mp4`)]);
  const cap = `💎 Luxus ve slevě: pět hvězd až o ${Math.round(Math.max(...L.map((o) => o.disc)))} % levněji\n\n${L.map((o) => `${FLAG[o.h.ctry] || ''} ${o.h.name} ★★★★★ · ${place(o.h)} · ${nights(o.n)}, ${BOARD[o.board] || ''}\n   ${kcs(k(old2(o)))} ➜ ${kcs(two(o))} pro dva (sleva ${Math.round(o.disc)} %)`).join('\n')}\n\nCeny pro dva včetně letenky, platí k dnešku.\nKterý bys bral? 👇 Ulož si to 📌\nVšechny najdeš na cervenypomeranc.cz (odkaz v profilu) 🍊\n\n#luxus #dovolena #5hvezd #zajezd #cestovani`;
  return { n, kind: 'lux', title: 'Luxus ve slevě (obrázek)', file: `${n}.mp4`, cover: `${n}.jpg`, dur: 9, caption: cap, gids: L.map((o) => o.h.gid), pin: 'Všechny luxusní hotely s odkazem najdeš na cervenypomeranc.cz 💎 Ceny hlídáme každé dvě hodiny.' };
}

// Doporučené časy pro 10 příspěvků denně
const SLOTS = ['7:30', '9:00', '10:30', '12:00', '13:30', '15:00', '16:30', '18:00', '19:30', '21:00', '20:15'];

// ------------------------------------------------------------ hlavní běh
const idx = await stateIndex();
const keepFrom = pragueDay(new Date(Date.now() - (KEEP_DAYS - 1) * 864e5));
const REGEN = await need();
idx.days = idx.days.filter((d) => d.day >= keepFrom && !(REGEN && d.day === TODAY));
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });
for (const d of idx.days) if (existsSync(join(STATE, d.day))) await cp(join(STATE, d.day), join(OUT, d.day), { recursive: true });

if (REGEN) {
  try {
    const { picks, C, used } = await pickOffers();
    const dir = join(OUT, TODAY); await mkdir(dir, { recursive: true });
    await rm(WORK, { recursive: true, force: true });
    const r = rng(DAYNO * 7919);
    const P = Object.fromEntries(picks.map((p) => [p.kind === 'deal' ? 'drop' : p.kind, p]));
    const notes = await makeNotes(C, 100, dir); // 100 = tip, 101 = ceny (dočasná čísla, níže přečíslujeme)
    const byKind = Object.fromEntries(notes.map((x) => [x.kind, x]));
    const posterPick = C.filter((o) => !used.has(o.h.gid) && /AI/.test(o.board) && o.n >= 6 && o.n <= 9 && o.value >= 1.15 && soonD(o, 90)).sort((a, b) => b.value - a.value)[0];
    if (posterPick) used.add(posterPick.h.gid);
    const rot = DAYNO % 3;
    const plan = [
      ['note-tip', async () => byKind['note-tip']],
      ['intro', (n) => makeIntro(C, used, n, dir)],
      ['where', (n) => makeWhere(C, used, n, dir, r)],
      ['note-data', async () => byKind['note-data']],
      ['myth', (n) => makeMyth(C, used, n, dir, r)],
      ['pecky', (n) => makePecky(C, used, n, dir)],
      ['guess', async (n) => P.guess && makeReel(P.guess, n, dir)],
      ['hints', (n) => makeHints(C, used, n, dir, r)],
      ['poster-drop', async (n) => P.drop && makePoster(P.drop.o[0], P.drop.kind === 'drop' ? 'drop' : (P.drop.o[0].h.stars >= 5 ? 'lux' : 'deal'), n, dir)],
      [['ab', 'opinion', 'moreless'][rot], (n) => (rot === 0 ? P.ab && makeReel(P.ab, n, dir) : rot === 1 ? makeOpinion(C, used, n, dir, r) : makeMoreLess(C, used, n, dir, r))],
      ['lux', (n) => makeLux(C, used, n, dir)],
    ];
    const items = [];
    for (const [i, [kind, fn]] of plan.entries()) {
      const n = i + 1;
      try {
        const it = await fn(n);
        if (!it) { console.log('reel přeskočen', kind); continue; }
        if (it.n !== n) { // poznámka: přejmenovat soubory na pořadí dne
          for (const ext of ['mp4', 'jpg']) await cp(join(dir, `${it.n}.${ext}`), join(dir, `${n}.${ext}`));
          for (const ext of ['mp4', 'jpg']) await rm(join(dir, `${it.n}.${ext}`), { force: true });
          it.n = n; it.file = `${n}.mp4`; it.cover = `${n}.jpg`;
        }
        it.time = SLOTS[i]; it.why = (FORMATS[it.kind] || {}).why || '';
        const SEND = { guess: 'Pošli to tomu, kdo pořád tvrdí, že dovolená je drahá 😄', ab: 'Pošli to tomu, s kým letíš, ať rozhodne 📩', where: 'Pošli to kámošovi, ať si tipne taky 📩', myth: 'Pošli to tomu, kdo tvrdí opak 😄', hints: 'Pošli to kámošovi, ať si tipne taky 📩', moreless: 'Pošli to tomu, kdo si myslí, že má odhad na ceny 😄', 'note-tip': 'Pošli to tomu, s kým letíš 📩', 'note-data': 'Pošli to tomu, kdo ti slíbil moře 😉' };
        if (SEND[it.kind] && !it.caption.includes('Pošli to')) { const k = it.caption.indexOf('\n\n'); it.caption = k > 0 ? it.caption.slice(0, k) + '\n' + SEND[it.kind] + it.caption.slice(k) : it.caption + '\n\n' + SEND[it.kind]; }
        items.push(it); console.log('reel', n, kind, it.title);
      } catch (e) { console.log('reel selhal', kind, e.message); }
    }
    if (items.length) idx.days.unshift({ day: TODAY, v: REELS_VERSION, gen: new Date().toISOString(), items });
  } finally { if (browser) await browser.close(); await rm(WORK, { recursive: true, force: true }); }
}
idx.days.sort((a, b) => b.day.localeCompare(a.day));
idx.formats = FORMATS;
await writeFile(join(OUT, 'index.json'), JSON.stringify(idx, null, 1));
console.log('reels:', idx.days.map((d) => `${d.day}×${d.items.length}`).join(', ') || 'žádné');
