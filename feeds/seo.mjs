// Statické stránky pro vyhledávače: /dovolena/<země>/, letoviska, odlety z letišť, měsíce, all inclusive, last/first minute.
// Spouští se po convert.mjs:  node seo.mjs [složka s daty webu] [výstupní složka]
// Všechno se počítá z aktuálních dat, stránky se přegenerují při každé aktualizaci (každé 2 h).
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { COUNTRIES, RESORTS, AIRPORTS, MONTHS, BOARD, RELATED } from './seo-dest.mjs';

const HERE = new URL('.', import.meta.url).pathname;
const DATA = process.argv[2] || HERE + 'out/web/';
const OUT = process.argv[3] || HERE + 'out/seo/';
const SITE = 'https://lovecdovolenych.cz';
const MIN_HOTELS = 6;

const M = JSON.parse(await readFile(DATA + 'main.json', 'utf8'));
const now = new Date(M.gen || Date.now());
const todayS = now.toISOString().slice(0, 10);
const minDep = new Date(now.getTime() + 2 * 864e5).toISOString().slice(0, 10);
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slug = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ostatni';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kc = (n) => Math.round(n).toLocaleString('cs-CZ').replace(/\s/g, ' ') + ' Kč';
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const dfmt = (s) => { const [y, m, d] = s.split('-'); return `${+d}. ${+m}.`; };
const dfmtY = (s) => { const [y, m, d] = s.split('-'); return `${+d}. ${+m}. ${y}`; };
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const genTime = now.toLocaleString('cs-CZ', { timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// ------------------------------------------------------------ podnebí z webové aplikace (orientační)
let CLIMA = {};
try {
  const app = await readFile(HERE + '../web/app.js', 'utf8');
  const i = app.indexOf('var DEST={'), j = app.indexOf('};', i);
  CLIMA = new Function(app.slice(i, j + 2) + 'return DEST;')();
} catch (e) { console.log('podnebí: ' + e.message); }
const CLIMA_C = { egypt: 'hrg', recko: 'her', turecko: 'ayt', emiraty: 'dxb', thajsko: 'hkt', 'kanarske-ostrovy': 'tfs', kypr: 'pfo', maledivy: 'mle', mauricius: 'mru',
  seychely: 'sez', zanzibar: 'znz', oman: 'mct', kapverdy: 'sid', bulharsko: 'var', tunisko: 'dje', spanelsko: 'pmi', albanie: 'dur' };
const CLIMA_M = [11, 0, 1, 2, 3, 5, 6, 7, 8]; // pořadí teplot v DEST: pro, led, úno, bře, dub, čer, čvc, srp, zář

// ------------------------------------------------------------ data: hotely a všechny termíny
const H = M.h.map((h) => ({ gid: h[0], name: h[1], stars: h[2] || 0, co: h[3], loc: h[4] || '', rating: h[5] || 0, reviews: h[6] || 0, img: h[7], isl: h[9] || '' }));
const byGid = new Map(H.map((h) => [h.gid, h]));
const MIN_NIGHTS = 5;
const T = []; // termíny: {h, p, dep, n, air, board, price, url}
const dfiles = {};
for (const c of new Set(H.map((h) => h.co))) {
  const f = `${DATA}d/${slug(c)}.json`;
  if (!existsSync(f)) continue;
  const D = JSON.parse(await readFile(f, 'utf8'));
  dfiles[c] = D;
  for (const [gid, dh] of Object.entries(D.h)) {
    const h = byGid.get(gid); if (!h) continue;
    for (const t of dh.t) {
      if (!t[1] || t[1] < minDep || !(t[5] > 0)) continue;
      if ((t[2] || 0) < MIN_NIGHTS) continue; // víkendovky a 2–4 noci nenabízíme: levné jen díky délce, ne díky ceně
      T.push({ h, p: t[0], dep: t[1], n: t[2] || 0, air: t[3] || '', board: t[4] || '', price: t[5], k: t[6], url: D.u[t[6]] || (dh.hu && dh.hu[t[0]]) || '' });
    }
  }
}
console.log(`SEO: ${H.length} hotelů, ${T.length} termínů`);

// ------------------------------------------------------------ výpočty pro sadu termínů
function stats(S) {
  const hotels = new Map();
  for (const t of S) { const a = hotels.get(t.h.gid) || []; a.push(t); hotels.set(t.h.gid, a); }
  const minOf = (arr) => arr.reduce((m, t) => (t.price < m.price ? t : m), arr[0]);
  const cheapest = S.length ? minOf(S) : null;
  const weekly = S.filter((t) => t.n >= 6 && t.n <= 8);
  const hMinWeek = [...groupBy(weekly, (t) => t.h.gid).values()].map((a) => minOf(a).price);
  const typical = median(hMinWeek);
  const months = [...groupBy(S, (t) => t.dep.slice(0, 7)).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, 12).map(([m, a]) => {
    const wk = a.filter((t) => t.n >= 6 && t.n <= 8);
    const hm = [...groupBy(wk.length >= 3 ? wk : a, (t) => t.h.gid).values()].map((x) => minOf(x).price);
    return { m, min: minOf(a).price, typ: median(hm), hotels: new Set(a.map((t) => t.h.gid)).size, t: minOf(a) };
  });
  const airports = [...groupBy(S.filter((t) => AIRPORTS[t.air]), (t) => t.air).entries()].map(([a, arr]) => ({ a, min: minOf(arr).price, hotels: new Set(arr.map((t) => t.h.gid)).size, t: minOf(arr) }))
    .sort((x, y) => y.hotels - x.hotels);
  const boards = [...groupBy(S.filter((t) => BOARD[t.board]), (t) => (t.board === 'UAI' ? 'AI' : t.board)).entries()].map(([b, arr]) => ({ b, min: minOf(arr).price, hotels: new Set(arr.map((t) => t.h.gid)).size }))
    .sort((x, y) => ['AI', 'FB', 'HB', 'BB', 'RO'].indexOf(x.b) - ['AI', 'FB', 'HB', 'BB', 'RO'].indexOf(y.b));
  return { hotels, cheapest, typical, months, airports, boards, terms: S.length };
}
function groupBy(arr, f) { const m = new Map(); for (const x of arr) { const k = f(x); const a = m.get(k); if (a) a.push(x); else m.set(k, [x]); } return m; }

// nejlepší nabídky: za každý hotel jeden termín, seřazeno podle „ceny za kvalitu“
function bestOffers(S, n = 12) {
  const per = [];
  for (const arr of groupBy(S, (t) => t.h.gid).values()) {
    const wk = arr.filter((t) => t.n >= 5 && t.n <= 10);
    const pool = wk.length ? wk : arr;
    per.push(pool.reduce((m, t) => (t.price / Math.max(t.n, 1) < m.price / Math.max(m.n, 1) ? t : m), pool[0]));
  }
  const ppn = (t) => t.price / Math.max(t.n, 1);
  const byStars = groupBy(per, (t) => Math.round(t.h.stars));
  const med = new Map([...byStars.entries()].map(([s, a]) => [s, median(a.map(ppn))]));
  for (const t of per) {
    const m = med.get(Math.round(t.h.stars)) || ppn(t);
    t.score = (m - ppn(t)) / m * 100 + (t.h.rating ? (t.h.rating - 7.5) * 6 : 0) + (t.h.stars >= 4 ? 4 : 0) + (t.board === 'AI' || t.board === 'UAI' ? 3 : 0);
    t.under = Math.round((m - ppn(t)) / m * 100);
  }
  per.sort((a, b) => b.score - a.score);
  const out = [], loc = {};
  for (const t of per) { if (out.length >= n) break; const k = t.h.loc || t.h.co; if ((loc[k] || 0) >= 3) continue; loc[k] = (loc[k] || 0) + 1; out.push(t); }
  return out;
}

// ------------------------------------------------------------ stránky
const PAGES = [];
const C = Object.fromEntries(COUNTRIES.map((c) => [c.slug, c]));
const termsOfCountry = (c) => T.filter((t) => t.h.co === c.co);
const hotelCount = (S) => new Set(S.map((t) => t.h.gid)).size;
const matchResort = (r) => (t) => (r.isl ? t.h.isl === r.isl : r.m.test(t.h.loc));

for (const c of COUNTRIES) {
  const S = termsOfCountry(c);
  if (hotelCount(S) < MIN_HOTELS) continue;
  const base = `/dovolena/${c.slug}/`;
  c.url = base; c.S = S;
  PAGES.push({ kind: 'country', c, url: base, S });
  for (const r of RESORTS.filter((r) => r.c === c.slug)) {
    const RS = S.filter(matchResort(r));
    if (hotelCount(RS) < MIN_HOTELS) continue;
    r.url = `${base}${r.slug}/`; r.S = RS;
    PAGES.push({ kind: 'resort', c, r, url: r.url, S: RS });
  }
  for (const [code, a] of Object.entries(AIRPORTS)) {
    const AS = S.filter((t) => t.air === code);
    if (hotelCount(AS) < 5 || hotelCount(AS) > hotelCount(S) * 0.85) continue; // skoro totéž co celá země = duplicita
    PAGES.push({ kind: 'airport', c, a, code, url: `${base}${a.slug}/`, S: AS });
  }
  const months = [...groupBy(S, (t) => t.dep.slice(0, 7)).entries()].sort((x, y) => (x[0] < y[0] ? -1 : 1)).slice(0, 12);
  for (const [ym, MS] of months) {
    if (hotelCount(MS) < 8) continue;
    const mi = +ym.slice(5, 7) - 1, y = ym.slice(0, 4);
    PAGES.push({ kind: 'month', c, ym, mi, y, url: `${base}${MONTHS[mi][0]}-${y}/`, S: MS });
  }
  const AI = S.filter((t) => t.board === 'AI' || t.board === 'UAI');
  if (hotelCount(AI) >= 8) PAGES.push({ kind: 'ai', c, url: `${base}all-inclusive/`, S: AI });
  const LM = S.filter((t) => t.dep <= addDays(todayS, 21));
  if (hotelCount(LM) >= 5) PAGES.push({ kind: 'lm', c, url: `${base}last-minute/`, S: LM });
  const FM = S.filter((t) => t.dep >= '2027-05-01' && t.dep <= '2027-10-31');
  if (hotelCount(FM) >= 5) PAGES.push({ kind: 'fm', c, url: `${base}first-minute-2027/`, S: FM });
}

// ------------------------------------------------------------ stránky hotelů /hotel/<slug>/ a rozcestníky /hotely/<země>/
// Jen hotely s dost vlastními daty (termíny, historie, víc cestovek), ať to nejsou prázdné kopie katalogu.
const PARTNER = { d: 'Dovolená.cz', i: 'Invia', c: 'Čedok', f: 'Fischer', e: 'Exim Tours', t: 'TUI' };
// Hodnota partnera pro nás (interní, na webu se neukazuje): r = provize v %, ck = cookie ve dnech, jist = jistota výplaty (0–1), ov = ověřeno.
// Použití: když jsou dvě nabídky stejného hotelu cenově do PREF_TOL, ukážeme tu od lépe platícího partnera. Jasně levnější vyhrává vždy.
const PVAL = {
  d: { r: 3, ck: 40, jist: 0.95, ov: 1 },   // Dovolená.cz: 3 %, 40 dní, nárok po zaplacení
  i: { r: 2, ck: 30, jist: 0.8, ov: 1 },    // Invia: 1 % + 1 Kč/klik, max 3 %, až po absolvování zájezdu
  c: { r: 3.8, ck: 30, jist: 0.9, ov: 1 },  // Čedok (CJ): prodej 3,8 %, 3měs. EPC 247,96 Kč – v CJ zatím bez produktového feedu
  f: { r: 3, ck: 30, jist: 0.9, ov: 1 },    // Fischer (CJ): prodej 3 %, 3měs. EPC 36,92 Kč (7. 12.)
  e: { r: 3, ck: 30, jist: 0.9, ov: 1 },    // Exim Tours (CJ): prodej 3 %, 3měs. EPC 48,32 Kč
  t: { r: 4, ck: 30, jist: 0.9, ov: 1 },    // TUI (CJ): prodej 4 %, 3měs. EPC 41,38 Kč
};
const PREF_TOL = 0.04; // do 4 % za noc dáme přednost lépe platícímu partnerovi
const pval = (p) => { const v = PVAL[p]; if (!v) return 2; return v.r * v.jist * (v.ck >= 30 ? 1 : v.ck >= 7 ? 0.85 : 0.6); };
let HIST = {};
try { HIST = JSON.parse(await readFile(HERE + 'state/hotels.json', 'utf8')); } catch { console.log('SEO: historie hotelů zatím není'); }
const termsBy = groupBy(T, (t) => t.h.gid);
const HP = [], HPG = new Map();
{
  const cand = [];
  for (const h of [...H].sort((a, b) => (a.gid < b.gid ? -1 : 1))) {
    const S = termsBy.get(h.gid); if (!S || S.length < 4) continue;
    const c = COUNTRIES.find((x) => x.co === h.co); if (!c || !c.url) continue;
    const det = (dfiles[h.co] && dfiles[h.co].h[h.gid]) || {};
    const parts = new Set(S.map((t) => t.p)), hist = HIST[h.gid] || [];
    if (!((det.p || '').length >= 120 || h.reviews > 0 || parts.size > 1)) continue;
    cand.push({ kind: 'hotel', h, c, det, S, parts, hist });
  }
  // stejný hotel pod dvěma ID (cestovky ho nespárovaly) = jedna stránka, ta s víc termíny
  const best = new Map();
  for (const x of cand) { const k = slug(x.h.name + ' ' + (x.h.loc || x.h.co)); const b = best.get(k); if (!b || x.S.length > b.S.length) best.set(k, x); }
  cand.splice(0, cand.length, ...cand.filter((x) => best.get(slug(x.h.name + ' ' + (x.h.loc || x.h.co))) === x));
  const cnt = {}; for (const x of cand) cnt[slug(x.h.name)] = (cnt[slug(x.h.name)] || 0) + 1;
  const used = new Set();
  for (const x of cand) {
    let s = slug(x.h.name); if (cnt[s] > 1) s = slug(x.h.name + ' ' + (x.h.loc || x.h.co));
    if (used.has(s)) s += '-' + x.h.gid.replace(/\D/g, '').slice(-6);
    used.add(s);
    x.url = `/hotel/${s}/`;
    x.r = RESORTS.find((r) => r.c === x.c.slug && r.url && matchResort(r)({ h: x.h }));
    HP.push(x); HPG.set(x.h.gid, x);
  }
}
// cena za noc proti hotelům stejné kategorie v letovisku (jinak v zemi)
const PEER = new Map();
{
  const ppnMin = (S) => { const wk = S.filter((t) => t.n >= 5 && t.n <= 10); const a = wk.length ? wk : S; return Math.min(...a.map((t) => t.price / Math.max(t.n, 1))); };
  for (const x of HP) x.ppn = ppnMin(x.S);
  const g = groupBy(HP, (x) => `${x.r ? x.r.slug : x.c.slug}|${Math.round(x.h.stars)}`);
  for (const [k, a] of g) if (a.length >= 5) PEER.set(k, median(a.map((x) => x.ppn)));
  const gc = groupBy(HP, (x) => `${x.c.slug}|${Math.round(x.h.stars)}`);
  for (const [k, a] of gc) if (a.length >= 5) PEER.set('c:' + k, median(a.map((x) => x.ppn)));
}
const HUBS = [...groupBy(HP, (x) => x.c.slug).entries()].map(([s, a]) => ({ c: C[s], list: a, url: `/hotely/${s}/` }));
for (const hb of HUBS) hb.c.hub = hb;
console.log(`SEO: ${HP.length} stránek hotelů`);

// ------------------------------------------------------------ texty stránek
function meta(p) {
  const c = p.c, st = p.st = stats(p.S), od = st.cheapest ? kc(st.cheapest.price) : '';
  const mon = (i) => MONTHS[i][1];
  switch (p.kind) {
    case 'country': return {
      title: `Dovolená ${c.loc}: zájezdy od ${od}, nejlevnější termíny | Lovec dovolených`,
      h1: `Dovolená ${c.loc}`, sub: `Aktuální zájezdy ${c.gen} od ${od} na osobu`,
      desc: `Zájezdy ${c.gen} z ${st.hotels.size} hotelů, od ${od}. Kdy je nejlevnější, odkud se létá, all inclusive a počasí. Ceny aktualizujeme každé 2 hodiny.` };
    case 'resort': return {
      title: `${p.r.name}: zájezdy od ${od}, kdy je nejlevněji | Lovec dovolených`,
      h1: `Dovolená ${p.r.loc}`, sub: `${c.name} · aktuální zájezdy ${p.r.gen} od ${od} na osobu`,
      desc: `${p.r.name}: ${st.hotels.size} hotelů a zájezdy od ${od}. Nejlevnější měsíce, odlety ${st.airports.slice(0, 3).map((x) => AIRPORTS[x.a].name).join(', ') || 'z Česka'}, all inclusive. Aktualizováno každé 2 hodiny.` };
    case 'airport': return {
      title: `${c.short || c.name} ${p.a.name}: zájezdy od ${od} | Lovec dovolených`,
      h1: `Zájezdy ${c.gen} ${p.a.name}`, sub: `Odlety z letiště ${p.a.city} · od ${od} na osobu`,
      desc: `Dovolená ${c.loc} s odletem ${p.a.name}: ${st.hotels.size} hotelů od ${od}. Termíny, ceny podle měsíců a nejlepší nabídky. Aktualizujeme každé 2 hodiny.` };
    case 'month': return {
      title: `${c.short || c.name} ${mon(p.mi)} ${p.y}: zájezdy od ${od}, počasí | Lovec dovolených`,
      h1: `Dovolená ${c.loc} ${mon(p.mi)} ${p.y}`, sub: `Zájezdy s odletem ${mon(p.mi)} ${p.y} · od ${od} na osobu`,
      desc: `Kam ${mon(p.mi)} ${p.y}? ${c.name}: ${st.hotels.size} hotelů s odletem ${mon(p.mi)} od ${od}. Teploty, ceny a nejlepší termíny.` };
    case 'ai': return {
      title: `${c.short || c.name} all inclusive: zájezdy od ${od} | Lovec dovolených`,
      h1: `${c.short || c.name} all inclusive`, sub: `Zájezdy ${c.gen} s all inclusive od ${od} na osobu`,
      desc: `All inclusive ${c.loc}: ${st.hotels.size} hotelů od ${od}. Porovnání cen podle měsíců a letišť, hodnocení hostů. Aktualizováno každé 2 hodiny.` };
    case 'lm': return {
      title: `Last minute ${c.short || c.name}: zájezdy od ${od} | Lovec dovolených`,
      h1: `Last minute ${c.loc}`, sub: `Odlety v příštích 3 týdnech · od ${od} na osobu`,
      desc: `Last minute ${c.gen} s odletem do 3 týdnů: ${st.hotels.size} hotelů od ${od}. Přehled aktualizujeme každé 2 hodiny.` };
    case 'fm': return {
      title: `First minute ${c.short || c.name} 2027: léto od ${od} | Lovec dovolených`,
      h1: `First minute ${c.short || c.name} 2027`, sub: `Léto a podzim 2027 · od ${od} na osobu`,
      desc: `First minute ${c.gen} na léto 2027: ${st.hotels.size} hotelů od ${od}. Které měsíce jsou nejlevnější a odkud se létá.` };
  }
}

function crumbs(p) {
  const a = [['Lovec dovolených', '/'], ['Dovolená', '/dovolena/']];
  a.push([p.c.short || p.c.name, p.c.url]);
  if (p.kind === 'resort') a.push([p.r.name, p.url]);
  else if (p.kind === 'airport') a.push([p.a.name, p.url]);
  else if (p.kind === 'month') a.push([`${MONTHS[p.mi][2]} ${p.y}`, p.url]);
  else if (p.kind === 'ai') a.push(['All inclusive', p.url]);
  else if (p.kind === 'lm') a.push(['Last minute', p.url]);
  else if (p.kind === 'fm') a.push(['First minute 2027', p.url]);
  return a;
}

function introHtml(p) {
  const c = p.c, st = p.st;
  const cheapMonth = [...st.months].filter((m) => m.typ).sort((a, b) => a.typ - b.typ)[0];
  const lines = [];
  if (p.kind === 'resort') lines.push(`<p>${esc(p.r.text)}</p>`);
  if (p.kind === 'country' || p.kind === 'resort') lines.push(`<p>${esc(c.who)}</p>`);
  if (p.kind === 'airport') lines.push(`<p>Všechny zájezdy ${esc(c.gen)} s odletem ${esc(p.a.name)}, které právě nabízí cestovky. ${esc(c.who)}</p>`);
  if (p.kind === 'month') {
    const ck = CLIMA[CLIMA_C[c.slug]]; const ti = CLIMA_M.indexOf(p.mi);
    lines.push(`<p>Zájezdy ${esc(c.gen)} s odletem ${MONTHS[p.mi][1]} ${p.y}. ${ck && ti >= 0 && ck.temps[ti] ? `Přes den bývá kolem ${ck.temps[ti]} °C. ` : ''}Nejlepší sezóna: ${esc(c.season)}.</p>`);
  }
  if (p.kind === 'ai') lines.push(`<p>Jen zájezdy se stravou all inclusive nebo ultra all inclusive. ${esc(c.who)}</p>`);
  if (p.kind === 'lm') lines.push(`<p>Zájezdy s odletem v příštích třech týdnech. Last minute se mění každou hodinu, tenhle přehled se přepočítává každé dvě hodiny.</p>`);
  if (p.kind === 'fm') lines.push(`<p>Léto a podzim 2027 v first minute: nejlepší pokoje a nejnižší ceny bývají do konce února. ${esc(c.tip)}</p>`);
  if (cheapMonth && p.kind !== 'month') lines.push(`<p>Teď vychází nejlevněji odlet <b>${MONTHS[+cheapMonth.m.slice(5, 7) - 1][1]} ${cheapMonth.m.slice(0, 4)}</b>, týden typicky kolem <b>${kc(cheapMonth.typ)}</b> na osobu.</p>`);
  return lines.join('\n');
}

function offersHtml(p) {
  const list = bestOffers(p.S);
  return `<div class="offs">${list.map((t, i) => {
    const h = t.h, place = h.loc && h.loc !== h.co ? `${h.loc}, ${h.co}` : h.co;
    const why = [];
    if (t.under >= 10) why.push(`o ${Math.min(t.under, 60)} % levnější než jiné ${Math.round(h.stars)}★ hotely tady`);
    if (h.rating >= 8.5) why.push(`hosté dávají ${String(h.rating).replace('.', ',')}/10`);
    return `<article class="off"><div class="on">${String(i + 1).padStart(2, '0')}</div><div class="ob">
<h3>${HPG.has(h.gid) ? `<a href="${HPG.get(h.gid).url}">${esc(h.name)}</a>` : esc(h.name)} <span class="st" aria-label="${Math.max(0, Math.round(h.stars || 0))} hvězdiček">${'★'.repeat(Math.max(0, Math.round(h.stars || 0)))}</span>${h.rating ? ` <span class="rt">${String(h.rating).replace('.', ',')}</span>` : ''}</h3>
<div class="ol">${esc(place)}</div>
<div class="of">${esc((AIRPORTS[t.air] || {}).name || t.air)} · ${dfmt(t.dep)}–${dfmt(addDays(t.dep, t.n || 7))} · ${t.n || '?'} nocí · ${esc(BOARD[t.board] || 'strava dle nabídky')}</div>
${why.length ? `<div class="ow">✓ ${esc(why.join(' · '))}</div>` : ''}</div>
<div class="op"><b>${kc(t.price)}</b><small>za osobu</small>${t.url ? `<a class="go" href="/api/go?u=${encodeURIComponent(t.url)}&amp;s=seo" target="_blank" rel="sponsored nofollow noopener" data-k="${PARTNER[t.p] || t.p}" data-x="${esc(h.co)}" data-v="${t.price}">Detail a cena →</a>` : ''}</div></article>`;
  }).join('\n')}</div>`;
}

function tableMonths(p) {
  const st = p.st, rows = st.months.filter((m) => m.hotels >= 2);
  if (rows.length < 2) return '';
  const mx = Math.max(...rows.map((m) => m.typ || m.min));
  const cheap = rows.reduce((a, b) => ((b.typ || b.min) < (a.typ || a.min) ? b : a));
  return `<section><h2>Kdy je nejlevnější${p.kind === 'resort' ? ' ' + esc(p.r.name) : ''}</h2>
<table class="tb"><thead><tr><th>Odlet</th><th>Od</th><th>Týden typicky</th><th>Hotelů</th></tr></thead><tbody>
${rows.map((m) => { const mi = +m.m.slice(5, 7) - 1; const link = p.kind === 'country' && PAGES.find((x) => x.kind === 'month' && x.c === p.c && x.ym === m.m);
    return `<tr${m === cheap ? ' class="hi"' : ''}><td>${link ? `<a href="${link.url}">${MONTHS[mi][2]} ${m.m.slice(0, 4)}</a>` : `${MONTHS[mi][2]} ${m.m.slice(0, 4)}`}</td><td>${kc(m.min)}</td><td><span class="bar"><i style="width:${Math.round((m.typ || m.min) / mx * 100)}%"></i></span>${m.typ ? kc(m.typ) : '–'}</td><td>${m.hotels}</td></tr>`; }).join('\n')}
</tbody></table><p class="note">„Od“ je nejlevnější termín v měsíci. „Týden typicky“ je střední cena 6–8 nocí napříč hotely, za osobu.</p></section>`;
}

function tableAirports(p) {
  const st = p.st; if (!st.airports.length || p.kind === 'airport') return '';
  return `<section><h2>Odkud se létá</h2><table class="tb"><thead><tr><th>Letiště</th><th>Od</th><th>Hotelů</th></tr></thead><tbody>
${st.airports.map((a) => { const link = p.kind === 'country' && PAGES.find((x) => x.kind === 'airport' && x.c === p.c && x.code === a.a);
    return `<tr><td>${link ? `<a href="${link.url}">${esc(AIRPORTS[a.a].city)}</a>` : esc(AIRPORTS[a.a].city)}</td><td>${kc(a.min)}</td><td>${a.hotels}</td></tr>`; }).join('\n')}
</tbody></table></section>`;
}

function tableBoards(p) {
  const b = p.st.boards; if (b.length < 2 || p.kind === 'ai') return '';
  return `<section><h2>Podle stravy</h2><table class="tb"><thead><tr><th>Strava</th><th>Od</th><th>Hotelů</th></tr></thead><tbody>
${b.map((x) => `<tr><td>${x.b === 'AI' ? `<a href="${p.c.url}all-inclusive/">${BOARD[x.b]}</a>` : BOARD[x.b]}</td><td>${kc(x.min)}</td><td>${x.hotels}</td></tr>`).join('\n')}
</tbody></table></section>`;
}

function climate(p) {
  const key = (p.r && p.r.dk) || CLIMA_C[p.c.slug]; const d = CLIMA[key];
  if (!d || !d.temps || !d.temps.length) return '';
  const order = CLIMA_M.map((m, i) => [m, d.temps[i]]).sort((a, b) => ((a[0] + 1) % 12) - ((b[0] + 1) % 12));
  return `<section><h2>Počasí a moře</h2><table class="tb clim"><thead><tr>${order.map(([m]) => `<th>${MONTHS[m][2].slice(0, 3)}</th>`).join('')}</tr></thead>
<tbody><tr>${order.map(([, t]) => `<td>${t}°</td>`).join('')}</tr></tbody></table>
<p class="note">Průměrná denní teplota vzduchu (orientačně). Moře ${esc(p.c.sea)}. Let ${esc(p.c.fly)}. Sezóna: ${esc(p.c.season)}.</p></section>`;
}

function subLinks(p) {
  const c = p.c, groups = [];
  const res = PAGES.filter((x) => x.kind === 'resort' && x.c === c && x !== p);
  if (res.length) groups.push(['Letoviska', res.map((x) => [x.r.name, x.url, x.st ? x.st.cheapest.price : stats(x.S).cheapest.price])]);
  const air = PAGES.filter((x) => x.kind === 'airport' && x.c === c && x !== p);
  if (air.length) groups.push(['Odlety', air.map((x) => [`${c.short || c.name} ${x.a.name}`, x.url])]);
  const mon = PAGES.filter((x) => x.kind === 'month' && x.c === c && x !== p);
  if (mon.length) groups.push(['Podle měsíce', mon.map((x) => [`${MONTHS[x.mi][2]} ${x.y}`, x.url])]);
  const oth = PAGES.filter((x) => ['ai', 'lm', 'fm', 'country'].includes(x.kind) && x.c === c && x !== p);
  if (oth.length) groups.push([`Další ${c.short || c.name}`, oth.map((x) => [x.kind === 'country' ? `Vše ${c.loc}` : x.kind === 'ai' ? 'All inclusive' : x.kind === 'lm' ? 'Last minute' : 'First minute 2027', x.url])]);
  const rel = (RELATED[c.slug] || []).map((s) => C[s]).filter((x) => x && x.url);
  if (rel.length) groups.push(['Kdo hledá ' + (c.short || c.name) + ', kouká i na', rel.map((x) => [x.short || x.name, x.url, stats(x.S).cheapest.price])]);
  return groups.map(([h, l]) => `<nav class="lk" aria-label="${esc(h)}"><h2>${esc(h)}</h2><div>${l.map(([t, u, pr]) => `<a href="${u}">${esc(t)}${pr ? ` <small>od ${kc(pr)}</small>` : ''}</a>`).join('')}</div></nav>`).join('\n');
}

function faq(p) {
  const c = p.c, st = p.st, where = p.kind === 'resort' ? p.r.loc : c.loc, kam = p.kind === 'resort' ? p.r.gen : c.gen;
  const q = [];
  if (st.cheapest) q.push([`Kolik stojí dovolená ${where}?`, `Nejlevnější zájezd teď stojí ${kc(st.cheapest.price)} na osobu (${st.cheapest.n} nocí, ${BOARD[st.cheapest.board] || 'strava dle nabídky'}, odlet ${dfmtY(st.cheapest.dep)}).${st.typical ? ` Týden typicky vychází kolem ${kc(st.typical)} na osobu.` : ''} Ceny se mění, přepočítáváme je každé dvě hodiny.`]);
  const cm = [...st.months].filter((m) => m.typ && m.hotels >= 3).sort((a, b) => a.typ - b.typ)[0];
  if (cm && p.kind !== 'month') q.push([`Kdy je nejlevnější dovolená ${where}?`, `Podle aktuálních nabídek je nejlevnější odlet ${MONTHS[+cm.m.slice(5, 7) - 1][1]} ${cm.m.slice(0, 4)}, kdy týden typicky stojí kolem ${kc(cm.typ)} na osobu.`]);
  if (st.airports.length && p.kind !== 'airport') q.push([`Odkud se létá ${kam}?`, st.airports.slice(0, 5).map((a) => `${AIRPORTS[a.a].name} od ${kc(a.min)}`).join(', ') + '.']);
  q.push([`Jak dlouho se letí ${kam}?`, `Let trvá ${c.fly}.`]);
  q.push([`Kdy je nejlepší sezóna ${where}?`, `${c.season.charAt(0).toUpperCase() + c.season.slice(1)}. Moře ${c.sea}.`]);
  return q;
}

// ------------------------------------------------------------ HTML
const TRACK = `<script>(function(){var Q=[],T;function f(){if(!Q.length)return;var b=JSON.stringify({e:Q.splice(0,10)});try{if(!(navigator.sendBeacon&&navigator.sendBeacon('/api/e',b)))fetch('/api/e',{method:'POST',body:b,keepalive:true})}catch(e){}}
function ev(e,o){o=o||{};o.ev=e;o.app=0;Q.push(o);clearTimeout(T);T=setTimeout(f,300)}addEventListener('pagehide',f);
var r='';try{r=new URL(document.referrer).hostname.replace(/^www\\./,'')}catch(e){}var s=/google|seznam|bing|duckduckgo/.test(r)?'vyhledávač ('+r.split('.')[0]+')':(r&&r.indexOf('cervenypomeranc')<0&&r.indexOf('lovecdovolenych')<0?r:'přímo');
ev('view',{src:'seo: '+s,k:location.pathname});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a.go');if(a){ev('click',{k:a.dataset.k,x:a.dataset.x,v:+a.dataset.v,src:'seo'});f();}},true);
[15,60].forEach(function(t){setTimeout(function(){if(!document.hidden)ev('stay',{v:t})},t*1000)});})();</script>`;

function page(p) {
  const m = meta(p), cr = crumbs(p), F = faq(p);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: cr.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: F.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const st = p.st;
  return `<!doctype html>
<html lang="cs"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.desc)}">
<link rel="canonical" href="${SITE}${p.url}">
<meta property="og:title" content="${esc(m.h1)} – zájezdy od ${st.cheapest ? kc(st.cheapest.price) : ''}"><meta property="og:description" content="${esc(m.desc)}">
<meta property="og:image" content="${SITE}/og.png"><meta property="og:url" content="${SITE}${p.url}"><meta property="og:type" content="website"><meta property="og:locale" content="cs_CZ"><meta property="og:site_name" content="Lovec dovolených">
<meta name="theme-color" content="#ffffff"><link rel="icon" href="/icon-192.png?v=2"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2"><link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/seo.css">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
</head><body>
<header class="top"><a class="brand" href="/"><img src="/icon-192.png?v=2" alt="" width="34" height="34">Lovec dovolených</a><a class="app" href="/">Dnešní tucet →</a></header>
<main class="w">
<nav class="bc" aria-label="Drobečková navigace">${cr.map(([n, u], i) => (i < cr.length - 1 ? `<a href="${u}">${esc(n)}</a>` : `<span>${esc(n)}</span>`)).join(' › ')}</nav>
<h1>${esc(m.h1)}</h1>
<p class="sub">${esc(m.sub)}</p>
<div class="facts">
<div><small>Nejlevněji</small><b>${st.cheapest ? kc(st.cheapest.price) : '–'}</b><span>${st.cheapest ? `${dfmt(st.cheapest.dep)} · ${st.cheapest.n} nocí` : ''}</span></div>
<div><small>Týden typicky</small><b>${st.typical ? kc(st.typical) : '–'}</b><span>za osobu, 6–8 nocí</span></div>
<div><small>Hotelů</small><b>${st.hotels.size}</b><span>${st.terms.toLocaleString('cs-CZ')} termínů</span></div>
<div><small>Let</small><b>${esc(p.c.fly.replace(/,.*$/, ''))}</b><span>${esc((st.airports[0] && AIRPORTS[st.airports[0].a].name) || '')}</span></div>
</div>
<p class="upd">Aktualizováno ${esc(genTime)} · ceny za osobu, přepočítáváme každé 2 hodiny</p>
<div class="intro">${introHtml(p)}</div>
<section><h2>Nejlepší nabídky teď</h2>${offersHtml(p)}<p class="note">Vybíráme podle ceny za noc proti hotelům stejné kategorie a podle hodnocení hostů. Rezervace probíhá přímo u cestovky.</p></section>
<aside class="trust"><b>Proč mi věřit</b><p>Nejsem cestovka a nic ti neprodávám. Každé dvě hodiny projdu nabídky šesti cestovek a ukážu ti, kde je to levnější, i kdybych tě měl poslat ke konkurenci.</p>${FB_GROUP ? `<a class="fb" href="${FB_GROUP}" target="_blank" rel="noopener">Přidej se k Lovcům na Facebooku →</a>` : ''}</aside>
<aside class="cta"><img src="/icon-192.png?v=2" alt="" width="48" height="48"><div><b>Chceš vědět, až ${esc(p.kind === 'resort' ? p.r.name : (p.c.short || p.c.name))} zlevní?</b><span>Přidej si Lovce na plochu. Každý den 12 nejlepších zájezdů a upozornění, když něco výrazně zlevní. Zdarma, bez registrace.</span></div><a href="/">Otevřít Lovce dovolených</a></aside>
${tableMonths(p)}
${tableAirports(p)}
${tableBoards(p)}
${climate(p)}
<section><h2>Na co si dát pozor</h2><p>${esc(p.c.watch)}</p><p><b>Tip:</b> ${esc(p.c.tip)}</p></section>
<section class="faq"><h2>Časté otázky</h2>${F.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}</section>
${hotelsSection(p)}
${subLinks(p)}
</main>
<footer class="ft"><p><a href="/">Dnešní tucet</a> · <a href="/dovolena/">Všechny destinace</a> · <a href="/hotely/">Hotely</a> · <a href="/jak-vybirame.html">Jak vybíráme</a> · <a href="/o-nas.html">O nás</a> · <a href="/ochrana-udaju.html">Ochrana údajů</a></p>
<p>Nejsme cestovní kancelář. Ukazujeme nabídky partnerů (Invia.cz, Dovolená.cz), nakupuješ přímo u nich. Za zprostředkování můžeme dostat provizi, cenu to neovlivní. Provozovatel: Kosacik Publishing, s.r.o., IČO 14231069.</p></footer>
${TRACK}
</body></html>`;
}

function indexPage() {
  const list = PAGES.filter((p) => p.kind === 'country');
  const title = 'Dovolená 2026/2027: kam a za kolik, všechny destinace | Lovec dovolených';
  const body = list.map((p) => {
    const st = p.st || stats(p.S), res = PAGES.filter((x) => x.kind === 'resort' && x.c === p.c);
    return `<article class="dst"><h2><a href="${p.url}">${esc(p.c.name)}</a></h2><p class="dp">od <b>${kc(st.cheapest.price)}</b> · ${st.hotels.size} hotelů${st.typical ? ` · týden typicky ${kc(st.typical)}` : ''}</p><p>${esc(p.c.who)}</p>${res.length ? `<p class="dr">${res.map((r) => `<a href="${r.url}">${esc(r.r.name)}</a>`).join('')}</p>` : ''}</article>`;
  }).join('\n');
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title><meta name="description" content="Přehled destinací s aktuálními cenami zájezdů: Egypt, Řecko, Turecko, Dubaj, Kanáry, Maledivy a další. Kdy je kde nejlevněji, odkud se létá. Aktualizováno každé 2 hodiny.">
<link rel="canonical" href="${SITE}/dovolena/"><meta property="og:image" content="${SITE}/og.png"><meta property="og:title" content="Dovolená: všechny destinace s aktuálními cenami">
<link rel="icon" href="/icon-192.png?v=2"><link rel="stylesheet" href="/seo.css"></head><body>
<header class="top"><a class="brand" href="/"><img src="/icon-192.png?v=2" alt="" width="34" height="34">Lovec dovolených</a><a class="app" href="/">Dnešní tucet →</a></header>
<main class="w"><nav class="bc"><a href="/">Lovec dovolených</a> › <span>Dovolená</span></nav><h1>Kam na dovolenou</h1><p class="sub">${list.length} destinací s aktuálními cenami · aktualizováno ${esc(genTime)}</p>
<div class="dsts">${body}</div></main>
<footer class="ft"><p><a href="/">Dnešní tucet</a> · <a href="/jak-vybirame.html">Jak vybíráme</a> · <a href="/o-nas.html">O nás</a></p><p>Nejsme cestovní kancelář. Ukazujeme nabídky partnerů, nakupuješ přímo u nich.</p></footer>${TRACK}</body></html>`;
}

// ------------------------------------------------------------ hotely: HTML
const hScore = (x) => (x.h.rating || 7) * Math.log10(10 + (x.h.reviews || 0)) + (x.parts.size > 1 ? 1 : 0) + Math.min(x.hist.length, 30) / 30;
const starsHtml = (n) => { n = Math.max(0, Math.min(5, Math.round(n || 0))); return n ? `<span class="st" aria-label="${n} hvězdiček">${'★'.repeat(n)}</span>` : ''; };
const rt = (r) => String(r).replace('.', ',');
const pl = (n, a, b, c) => (n === 1 ? a : n >= 2 && n <= 4 ? b : c);
const goA = (t, txt, cls = 'go') => (t.url ? `<a class="${cls}" href="/api/go?u=${encodeURIComponent(t.url)}&amp;s=seo-h" target="_blank" rel="sponsored nofollow noopener" data-k="${esc(PARTNER[t.p] || t.p)}" data-x="${esc(t.h.co)}" data-v="${t.price}">${txt}</a>` : '');
const place = (h) => (h.loc && h.loc !== h.co ? `${h.loc}, ${h.co}` : h.co);
const dnum = (n) => { const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; };

function hotelsSection(p) {
  if (!['country', 'resort'].includes(p.kind)) return '';
  const list = HP.filter((x) => x.c === p.c && (p.kind !== 'resort' || x.r === p.r)).sort((a, b) => hScore(b) - hScore(a));
  if (list.length < 3) return '';
  const top = list.slice(0, 24), where = p.kind === 'resort' ? p.r.loc : p.c.loc;
  return `<section><h2>Hotely ${esc(where)}: ceny a vývoj</h2><div class="hl2">${top.map((x) => `<a href="${x.url}"><b>${esc(x.h.name)}</b> ${starsHtml(x.h.stars)}<small>${x.h.rating ? `${rt(x.h.rating)}/10 · ` : ''}od ${kc(Math.min(...x.S.map((t) => t.price)))}</small></a>`).join('')}</div>
${p.c.hub ? `<p><a href="${p.c.hub.url}">Všechny hotely ${esc(p.c.loc)} (${p.c.hub.list.length}) →</a></p>` : ''}</section>`;
}

function hotelVerdict(x) {
  const H0 = x.hist;
  if (H0.length < 2) return null;
  const useW = H0.filter((e) => e[2] > 0).length >= H0.length * 0.7 && H0[H0.length - 1][2] > 0;
  const ser = H0.map((e) => [e[0], useW ? e[2] || e[1] : e[1]]);
  const n = ser.length, cur = ser[n - 1][1];
  const prev = ser.slice(0, -1), mn = Math.min(...prev.map((e) => e[1])), mnAt = prev.find((e) => e[1] === mn);
  const d7 = n >= 8 ? ser[n - 8][1] : ser[0][1];
  const base = { ser, useW, n, cur, chg: cur - d7, chgDays: n >= 8 ? 7 : n - 1 };
  if (n < 5) return { ...base, c: 'new', t: '', s: '' };
  const yd = prev[prev.length - 1][1];
  if (cur < mn && (yd - cur) / yd > 0.2) return { ...base, c: 'ok', t: 'Objevil se nový levnější termín', s: `Dnes ${kc(cur)}${useW ? ' za týden' : ''}. Dosud nejlevnější${useW ? ' týden' : ''} za ${n - 1} ${pl(n - 1, 'den', 'dny', 'dní')} stál ${kc(mn)}. Takové termíny mizí rychle.` };
  if (cur < mn) return { ...base, c: 'ok', t: `Nejlevnější za ${n} ${pl(n, 'den', 'dny', 'dní')} sledování`, s: `Dnes ${kc(cur)}${useW ? ' za týden' : ''}, předtím nejméně ${kc(mn)}. Dobrá chvíle koupit.` };
  if (cur === mn) { const k = ser.filter((e) => e[1] === cur).length; return { ...base, c: 'ok2', t: `Nejnižší cena za ${n} ${pl(n, 'den', 'dny', 'dní')} sledování`, s: k === n ? `Cena se celou dobu drží na ${kc(cur)}${useW ? ' za týden' : ''}, levněji jsme ji tu neviděli.` : `Dnes ${kc(cur)}${useW ? ' za týden' : ''}, stejně jako nejlevněji dřív. Levněji jsme ji neviděli.` }; }
  if (cur <= mn * 1.03) return { ...base, c: 'ok2', t: 'Blízko nejnižší ceny', s: `Nejlevněji to bylo ${dfmt(dnum(mnAt[0]))} za ${kc(mn)}, dnes ${kc(cur)}. Rozdíl je malý.` };
  return { ...base, c: 'wait', t: `Bývalo levněji o ${kc(cur - mn)}`, s: `${dfmt(dnum(mnAt[0]))} to stálo ${kc(mn)}. Pokud nespěcháš, nech si cenu pohlídat.` };
}

function chartSvg(ser) {
  if (ser.length < 3) return '';
  const W = 640, Hh = 170, pad = 8, v = ser.map((e) => e[1]), mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
  const X = (i) => pad + (i / (ser.length - 1)) * (W - 2 * pad), Y = (p) => pad + 14 + (1 - (p - mn) / rg) * (Hh - 2 * pad - 30);
  const pts = ser.map((e, i) => `${X(i).toFixed(1)},${Y(e[1]).toFixed(1)}`).join(' ');
  const iMin = v.lastIndexOf(mn);
  return `<svg class="hch" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Vývoj nejnižší ceny za ${ser.length} dní, od ${kc(mn)} do ${kc(mx)}">
<polygon points="${X(0)},${Hh - 16} ${pts} ${X(ser.length - 1)},${Hh - 16}" class="ar"/><polyline points="${pts}" class="ln"/>
<circle cx="${X(iMin)}" cy="${Y(mn)}" r="5" class="mn"/><circle cx="${X(ser.length - 1)}" cy="${Y(v[v.length - 1])}" r="5" class="cu"/>
<text x="${pad}" y="${Hh - 2}">${dfmt(dnum(ser[0][0]))}</text><text x="${W - pad}" y="${Hh - 2}" text-anchor="end">dnes</text>
<text x="${pad}" y="12">max ${kc(mx)}</text><text x="${W - pad}" y="12" text-anchor="end">min ${kc(mn)}</text></svg>`;
}

function partnerCompare(x) {
  if (x.parts.size < 2) return '';
  const key = (t) => [t.dep, t.n, t.board, t.air].join('|');
  const by = {};
  for (const t of x.S) { const m = (by[t.p] ??= new Map()); const k = key(t); if (!m.has(k) || m.get(k).price > t.price) m.set(k, t); }
  const ps = Object.keys(by).sort((a, b) => 'dicfet'.indexOf(a) - 'dicfet'.indexOf(b)), nm = (p) => PARTNER[p] || p;
  const mins = ps.map((p) => [p, Math.min(...[...by[p].values()].map((t) => t.price))]).sort((a, b) => a[1] - b[1]);
  const keys = new Set(ps.flatMap((p) => [...by[p].keys()]));
  const rows = [...keys].map((k) => ps.map((p) => by[p].get(k) || null)).filter((r) => r.filter(Boolean).length >= 2);
  let h = `<section><h2>Kde je ${esc(x.h.name)} levnější</h2><p>Tenhle hotel prodává ${ps.length > 2 ? ps.slice(0, -1).map(nm).join(', ') + ' a ' + nm(ps[ps.length - 1]) : ps.map(nm).join(' i ')}. Nejlevněji teď: ${mins.map(([p, v]) => `<b>${nm(p)}</b> od ${kc(v)}`).join(', ')}.</p>`;
  if (rows.length) {
    const win = {}; let maxD = 0;
    for (const r of rows) { const ts = r.filter(Boolean), lo = Math.min(...ts.map((t) => t.price)), hi = Math.max(...ts.map((t) => t.price)); if (hi > lo) { const w = ts.find((t) => t.price === lo).p; win[w] = (win[w] || 0) + 1; } maxD = Math.max(maxD, hi - lo); }
    const ws = Object.entries(win).sort((a, b) => b[1] - a[1]);
    h += `<p>Našli jsme <b>${rows.length} ${pl(rows.length, 'stejný termín', 'stejné termíny', 'stejných termínů')}</b> u víc cestovek (stejný odlet, délka, strava i letiště).${ws.length ? ` Levnější byla nejčastěji <b>${nm(ws[0][0])}</b> (${ws[0][1]}× z ${rows.length}), rozdíl až <b>${kc(maxD)}</b> na osobu.` : ' Ceny jsou všude stejné.'}</p>`;
    const spread = (r) => { const ts = r.filter(Boolean); return Math.max(...ts.map((t) => t.price)) - Math.min(...ts.map((t) => t.price)); };
    const show = rows.sort((a, b) => spread(b) - spread(a)).slice(0, 8).sort((a, b) => (a.find(Boolean).dep < b.find(Boolean).dep ? -1 : 1));
    h += `<div class="tbw"><table class="tb cmp"><thead><tr><th>Termín</th>${ps.map((p) => `<th>${nm(p)}</th>`).join('')}</tr></thead><tbody>${show.map((r) => {
      const f = r.find(Boolean), ts = r.filter(Boolean), lo = Math.min(...ts.map((t) => t.price)), diff = spread(r) > 0;
      return `<tr><td>${dfmt(f.dep)} · ${f.n} n. · ${esc((AIRPORTS[f.air] || {}).city || f.air)}</td>${r.map((t) => (t ? `<td${t.price === lo && diff ? ' class="win"' : ''}>${goA(t, kc(t.price), 'go gs')}</td>` : '<td>–</td>')).join('')}</tr>`;
    }).join('')}</tbody></table></div>`;
  }
  return h + '</section>';
}

function hotelFacts(x) {
  const S = x.S, h = x.h, minOf = (a) => a.reduce((m, t) => (t.price < m.price ? t : m), a[0]);
  const cheapest = minOf(S), wk = S.filter((t) => t.n >= 6 && t.n <= 8), cheapW = wk.length ? minOf(wk) : null;
  const months = [...groupBy(S, (t) => t.dep.slice(0, 7)).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, 12).map(([m, a]) => ({ m, t: minOf(a), cnt: a.length }));
  const boards = [...groupBy(S.filter((t) => BOARD[t.board]), (t) => t.board).entries()].map(([b, a]) => ({ b, t: minOf(a) }));
  const airports = [...groupBy(S.filter((t) => AIRPORTS[t.air]), (t) => t.air).entries()].map(([a, arr]) => ({ a, t: minOf(arr) })).sort((p, q) => p.t.price - q.t.price);
  const peer = PEER.get(`${x.r ? x.r.slug : x.c.slug}|${Math.round(h.stars)}`) || PEER.get(`c:${x.c.slug}|${Math.round(h.stars)}`);
  const under = peer ? Math.round((peer - x.ppn) / peer * 100) : null;
  return { cheapest, cheapW, months, boards, airports, under };
}

// Lovcův hlas: krátký osobní komentář z dat (bez vymýšlení – jen co víme)
function lovecSays(x, F0, v) {
  const h = x.h, st = Math.round(h.stars) || 0, out = [];
  const loc = x.r ? x.r.loc : x.c.loc;
  if (F0.under != null && F0.under >= 15) out.push(`Za tuhle cenu je to jeden z nejlevnějších ${st ? st + 'hvězdičkových' : ''} hotelů ${loc}. Za noc vychází zhruba o ${Math.min(F0.under, 60)} % levněji než ostatní.`);
  else if (F0.under != null && F0.under <= -25) out.push(`Levný není. Za noc je dražší než podobné hotely kolem. Platíš za jméno nebo polohu, tak ať to stojí za to.`);
  else if (st) out.push(`Cenově normální ${st}hvězdičkový hotel ${loc}. Nic přeplaceného, nic zázračného.`);
  if (h.rating >= 8.5) out.push(`Hosté ho chválí, ${rt(h.rating)} z 10${h.reviews > 5 ? ` od ${h.reviews} lidí` : ''}. To se tak často nevidí.`);
  else if (h.rating >= 7.5) out.push(`Hosté jsou spokojení, ${rt(h.rating)} z 10.`);
  else if (h.rating > 0) out.push(`Hodnocení hostů je slabší, ${rt(h.rating)} z 10. Než koupíš, přečti si recenze.`);
  const bi = beachInfo(x.det.p);
  if (bi && bi.m === 0) out.push('Pláž je přímo u hotelu.');
  else if (bi && bi.m <= 500) out.push(`K pláži je to podle cestovky kolem ${bi.t.replace(' od pláže', '')}.`);
  else if (bi) out.push(`K pláži je to daleko (${bi.t}). Počítej s chozením nebo autobusem.`);
  if (v && v.n >= 5) out.push(v.c === 'wait' ? `Teď bych nespěchal: ${v.s.charAt(0).toLowerCase() + v.s.slice(1)}` : `${v.t}. Dobrá chvíle.`);
  return out;
}
const FB_GROUP = 'https://www.facebook.com/share/g/1FLVfFfyS5/'; // FB skupina Lovci dovolených

function hotelPage(x) {
  const h = x.h, c = x.c, F0 = hotelFacts(x), v = hotelVerdict(x), od = kc(F0.cheapest.price);
  const where = x.r ? x.r.name : (h.loc || c.short || c.name), plc = place(h);
  const airNames = F0.airports.slice(0, 4).map((a) => AIRPORTS[a.a].city);
  const ai = F0.boards.find((b) => b.b === 'AI' || b.b === 'UAI');
  const cheapM = [...F0.months].sort((a, b) => a.t.price - b.t.price)[0];
  const title = `${h.name}${h.stars ? ` ${Math.round(h.stars)}*` : ''}, ${where}: zájezdy od ${od}, vývoj ceny | Lovec dovolených`;
  const desc = `${h.name} (${plc}): zájezdy od ${od}, nejlevnější termín ${dfmtY(F0.cheapest.dep)}. Vývoj ceny den po dni, srovnání ${[...x.parts].map((p) => PARTNER[p]).join(' a ')}${airNames.length ? `, odlety ${airNames.join(', ')}` : ''}. Aktualizováno každé 2 hodiny.`;
  const hl = [];
  if (h.rating) hl.push(`Hosté hodnotí <b>${rt(h.rating)}/10</b>${h.reviews > 1 ? ` (${h.reviews.toLocaleString('cs-CZ')} hodnocení)` : ''}`);
  if (F0.under != null && F0.under >= 8) hl.push(`Za noc o <b>${Math.min(F0.under, 60)} % levnější</b> než jiné ${Math.round(h.stars)}★ hotely ${esc(x.r ? x.r.loc : c.loc)}`);
  if (F0.under != null && F0.under <= -25) hl.push(`Dražší než podobné ${Math.round(h.stars)}★ hotely ${esc(x.r ? x.r.loc : c.loc)} (o ${Math.min(-F0.under, 200)} % za noc)`);
  if (ai) hl.push(`${BOARD[ai.b].charAt(0).toUpperCase() + BOARD[ai.b].slice(1)} od <b>${kc(ai.t.price)}</b>`);
  if (airNames.length) hl.push(`Odlety: ${esc(airNames.join(', '))}`);
  if (cheapM && F0.months.length > 1) hl.push(`Nejlevněji ${MONTHS[+cheapM.m.slice(5, 7) - 1][1]} ${cheapM.m.slice(0, 4)} (od ${kc(cheapM.t.price)})`);
  if (x.parts.size > 1) hl.push(`Prodává ${[...x.parts].map((p) => PARTNER[p]).join(' i ')}, ceny porovnáváme`);
  const cr = [['Lovec dovolených', '/'], ['Dovolená', '/dovolena/'], [c.short || c.name, c.url]];
  if (x.r) cr.push([x.r.name, x.r.url]);
  cr.push([h.name, x.url]);
  const F = [];
  F.push([`Kolik stojí ${h.name}?`, `Nejlevnější zájezd teď stojí ${od} na osobu (${F0.cheapest.n} nocí, ${BOARD[F0.cheapest.board] || 'strava dle nabídky'}, odlet ${dfmtY(F0.cheapest.dep)}${AIRPORTS[F0.cheapest.air] ? ' ' + AIRPORTS[F0.cheapest.air].name : ''}).${F0.cheapW ? ` Týden vychází nejlevněji na ${kc(F0.cheapW.price)}.` : ''}`]);
  if (cheapM && F0.months.length > 1) F.push([`Kdy je ${h.name} nejlevnější?`, `Podle aktuálních nabídek ${MONTHS[+cheapM.m.slice(5, 7) - 1][1]} ${cheapM.m.slice(0, 4)}, od ${kc(cheapM.t.price)} na osobu.`]);
  if (v && v.n >= 5) F.push([`Je teď dobrá cena?`, `${v.t}. ${v.s}`]);
  if (F0.airports.length) F.push([`Odkud se do hotelu ${h.name} létá?`, F0.airports.slice(0, 5).map((a) => `${AIRPORTS[a.a].name} od ${kc(a.t.price)}`).join(', ') + '.']);
  if (F0.boards.length) F.push([`Jakou stravu ${h.name} nabízí?`, F0.boards.map((b) => `${BOARD[b.b]} od ${kc(b.t.price)}`).join(', ') + '.']);
  if (x.parts.size > 1) F.push([`Kde koupit ${h.name} nejlevněji?`, `Hotel prodává ${[...x.parts].map((p) => PARTNER[p]).join(' i ')}. Ceny stejných termínů porovnáváme každé dvě hodiny, aktuální srovnání je výš na stránce.`]);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: cr.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) },
    { '@context': 'https://schema.org', '@type': 'Hotel', name: h.name, url: SITE + x.url, image: (x.det.g || [h.img]).filter(Boolean).slice(0, 3), address: { '@type': 'PostalAddress', addressLocality: h.loc || undefined, addressCountry: h.co },
      ...(h.stars ? { starRating: { '@type': 'Rating', ratingValue: Math.round(h.stars) } } : {}), priceRange: `od ${od} za osobu` },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: F.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) },
  ];
  const gal = (x.det.g && x.det.g.length ? x.det.g : [h.img]).filter(Boolean).slice(0, 5);
  const others = HP.filter((y) => y !== x && y.c === c && (x.r ? y.r === x.r : y.h.loc === h.loc)).sort((a, b) => hScore(b) - hScore(a)).slice(0, 8);
  const others2 = others.length < 4 ? HP.filter((y) => y !== x && y.c === c && !others.includes(y) && Math.round(y.h.stars) === Math.round(h.stars)).sort((a, b) => hScore(b) - hScore(a)).slice(0, 8 - others.length) : [];
  const near = [...others, ...others2];
  const months = F0.months.filter((m) => m.t.url);
  const seenT = new Map(), cheapTerms = [];
  for (const t of [...x.S].sort((a, b) => a.price - b.price)) {
    const k = `${t.p}|${t.n}|${t.board}|${t.price}`; if (seenT.has(k)) continue; seenT.set(k, 1);
    cheapTerms.push(t); if (cheapTerms.length >= 10) break;
  }
  cheapTerms.sort((a, b) => (a.dep < b.dep ? -1 : 1));
  return `<!doctype html>
<html lang="cs"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${x.url}">
<meta property="og:title" content="${esc(h.name)} – zájezdy od ${od}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(gal[0] || SITE + '/og.png')}"><meta property="og:url" content="${SITE}${x.url}"><meta property="og:type" content="website"><meta property="og:locale" content="cs_CZ"><meta property="og:site_name" content="Lovec dovolených">
<meta name="theme-color" content="#ffffff"><link rel="icon" href="/icon-192.png?v=2"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2"><link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/seo.css">
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head><body class="hp">
<header class="top"><a class="brand" href="/"><img src="/icon-192.png?v=2" alt="" width="34" height="34">Lovec dovolených</a><a class="app" href="/">Dnešní tucet →</a></header>
<main class="w">
<nav class="bc" aria-label="Drobečková navigace">${cr.map(([n, u], i) => (i < cr.length - 1 ? `<a href="${u}">${esc(n)}</a>` : `<span>${esc(n)}</span>`)).join(' › ')}</nav>
<h1>${esc(h.name)}</h1>
<p class="sub">${starsHtml(h.stars)} ${esc(plc)}${h.rating ? ` · hosté ${rt(h.rating)}/10` : ''}</p>
${gal.length ? `<div class="gal">${gal.map((g, i) => `<img src="${esc(g)}" alt="${esc(h.name)}${i ? ' – foto ' + (i + 1) : ''}" loading="${i ? 'lazy' : 'eager'}" referrerpolicy="no-referrer" decoding="async">`).join('')}</div>` : ''}
<div class="hbuy"><div><small>Nejlevnější zájezd teď</small><b>${od}</b><span>za osobu · ${dfmt(F0.cheapest.dep)}–${dfmt(addDays(F0.cheapest.dep, F0.cheapest.n || 7))} · ${F0.cheapest.n} nocí · ${esc(BOARD[F0.cheapest.board] || 'strava dle nabídky')}${AIRPORTS[F0.cheapest.air] ? ' · ' + AIRPORTS[F0.cheapest.air].name : ''}</span></div>${goA(F0.cheapest, `Na nabídku u ${PARTNER[F0.cheapest.p] || 'cestovky'} →`, 'go big')}</div>
${(() => { const L = lovecSays(x, F0, v); return L.length ? `<section class="lov"><div class="lovh"><img src="/icon-192.png?v=2" alt="" width="40" height="40"><div><b>Lovec říká</b><small>Cenu kontroluju každé dvě hodiny u šesti cestovek</small></div></div><p>${L.map(esc).join(' ')}</p><p class="sig">Kup to, nebo nekup. Já ti jen říkám, jak to je.</p></section>` : ''; })()}
${v && v.c !== 'new' ? `<div class="hv ${v.c}"><b>${esc(v.t)}</b><span>${esc(v.s)}</span>${v.n >= 3 && v.chg ? `<em>${v.chg < 0 ? '▼' : '▲'} ${kc(Math.abs(v.chg))} za ${v.chgDays} ${pl(v.chgDays, 'den', 'dny', 'dní')}</em>` : ''}</div>` : ''}
${hl.length ? `<ul class="hhl">${hl.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
${v && v.ser.length >= 3 ? `<section><h2>Vývoj ceny</h2>${chartSvg(v.ser)}<p class="note">Nejnižší cena ${v.useW ? 'týdenního zájezdu (6–8 nocí)' : 'zájezdu'} za osobu, jak ji den po dni zaznamenáváme u všech cestovek. Historie roste každý den.</p></section>` : ''}
<aside class="trust"><b>Proč mi věřit</b><p>Nejsem cestovka a nic ti neprodávám. Každé dvě hodiny projdu nabídky šesti cestovek a ukážu ti, kde je to levnější, i kdybych tě měl poslat ke konkurenci.</p>${FB_GROUP ? `<a class="fb" href="${FB_GROUP}" target="_blank" rel="noopener">Přidej se k Lovcům na Facebooku →</a>` : ''}</aside>
<aside class="cta"><img src="/icon-192.png?v=2" alt="" width="48" height="48"><div><b>Chceš vědět, až ${esc(h.name)} zlevní?</b><span>V aplikaci Lovec dovolených klepni na 🔔 Hlídat cenu. Jakmile cena spadne, pošleme ti upozornění. Zdarma, bez registrace.</span></div><a href="/#hotel-${encodeURIComponent(h.gid)}">🔔 Hlídat cenu</a></aside>
${months.length > 1 ? `<section><h2>Nejlevnější termín v každém měsíci</h2><table class="tb trm"><thead><tr><th>Odlet</th><th>Délka a strava</th><th>Cena</th></tr></thead><tbody>
${months.map((m) => { const t = m.t, best = m === cheapM; return `<tr${best ? ' class="hi"' : ''}><td><b>${MONTHS[+m.m.slice(5, 7) - 1][2]} ${m.m.slice(0, 4)}</b><br><small>${dfmt(t.dep)}${AIRPORTS[t.air] ? ' ' + AIRPORTS[t.air].name : ''}</small></td><td>${t.n} nocí<br><small>${esc(BOARD[t.board] || 'dle nabídky')} · ${esc(PARTNER[t.p] || '')}</small></td><td>${goA(t, kc(t.price) + ' →', 'go gs')}</td></tr>`; }).join('\n')}
</tbody></table><p class="note">Ceny za osobu při obsazení dvěma dospělými. Konečnou cenu i dostupnost potvrzuje cestovka.</p></section>` : ''}
${partnerCompare(x)}
<section><h2>Nejlevnější termíny</h2><div class="offs">${cheapTerms.map((t) => `<article class="off"><div class="ob"><h3>${dfmt(t.dep)}–${dfmt(addDays(t.dep, t.n || 7))} · ${t.n} nocí</h3><div class="of">${esc((AIRPORTS[t.air] || {}).name || t.air || '')} · ${esc(BOARD[t.board] || 'strava dle nabídky')} · ${esc(PARTNER[t.p] || '')}</div></div><div class="op"><b>${kc(t.price)}</b><small>za osobu</small>${goA(t, 'Detail a cena →')}</div></article>`).join('\n')}</div></section>
${x.det.p ? `<section><h2>O hotelu</h2><p>${esc(x.det.p)}</p><p class="note">Popis od cestovky.</p></section>` : ''}
${F0.airports.length > 1 ? `<section><h2>Odkud se létá</h2><table class="tb"><thead><tr><th>Letiště</th><th>Od</th></tr></thead><tbody>${F0.airports.map((a) => `<tr><td>${esc(AIRPORTS[a.a].city)}</td><td>${goA(a.t, kc(a.t.price), 'go gs')}</td></tr>`).join('')}</tbody></table></section>` : ''}
<section class="faq"><h2>Časté otázky</h2>${F.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join('\n')}</section>
${near.length ? `<nav class="lk" aria-label="Podobné hotely"><h2>${x.r ? 'Další hotely ' + esc(x.r.loc) : 'Podobné hotely ' + esc(c.loc)}</h2><div>${near.map((y) => `<a href="${y.url}">${esc(y.h.name)} ${starsHtml(y.h.stars)} <small>od ${kc(Math.min(...y.S.map((t) => t.price)))}</small></a>`).join('')}</div></nav>` : ''}
<nav class="lk" aria-label="Destinace"><h2>Víc ${esc(c.gen)}</h2><div>${x.r ? `<a href="${x.r.url}">Vše ${esc(x.r.loc)}</a>` : ''}<a href="${c.url}">Dovolená ${esc(c.loc)}</a>${PAGES.find((p) => p.kind === 'ai' && p.c === c) ? `<a href="${c.url}all-inclusive/">All inclusive</a>` : ''}${PAGES.find((p) => p.kind === 'lm' && p.c === c) ? `<a href="${c.url}last-minute/">Last minute</a>` : ''}${c.hub ? `<a href="${c.hub.url}">Všechny hotely</a>` : ''}</div></nav>
<p class="upd">Aktualizováno ${esc(genTime)}</p>
</main>
<footer class="ft"><p><a href="/">Dnešní tucet</a> · <a href="/dovolena/">Všechny destinace</a> · <a href="/hotely/">Hotely</a> · <a href="/jak-vybirame.html">Jak vybíráme</a> · <a href="/o-nas.html">O nás</a> · <a href="/ochrana-udaju.html">Ochrana údajů</a></p>
<p>Nejsme cestovní kancelář. Ukazujeme nabídky partnerů, nakupuješ přímo u nich. Za zprostředkování můžeme dostat provizi, cenu to neovlivní. Provozovatel: Kosacik Publishing, s.r.o., IČO 14231069.</p></footer>
<div class="stk" id="stk"><div><b id="stkp">${od}</b><small id="stkt">${dfmt(F0.cheapest.dep)} · ${F0.cheapest.n} nocí · ${esc(BOARD[F0.cheapest.board] || '')}</small></div>${goA(F0.cheapest, 'Na nabídku →', 'go stkb')}</div>
<script>window.__T=${JSON.stringify(x.S.map((t) => [t.k || '', t.dep, t.n, t.board, t.air, t.price, t.p, t.url ? '/api/go?u=' + encodeURIComponent(t.url) + '&s=seo-ad' : '']))};
(function(){var q=new URLSearchParams(location.search),k=q.get('t');if(!k)return;var t=(window.__T||[]).filter(function(r){return r[0]===k})[0];if(!t||!t[7])return;
var B={AI:'all inclusive',UAI:'ultra all inclusive',FB:'plná penze',HB:'polopenze',BB:'snídaně',RO:'bez stravy'},P={d:'Dovolená.cz',i:'Invia',c:'Čedok',f:'Fischer',e:'Exim Tours',t:'TUI'},A={PRG:'z Prahy',BRQ:'z Brna',OSR:'z Ostravy',VIE:'z Vídně',KTW:'z Katovic',BTS:'z Bratislavy',PED:'z Pardubic'};
var d=t[1].split('-'),pr=t[5].toLocaleString('cs-CZ').replace(/\\s/g,'\u00a0')+'\u00a0Kč',inf=(+d[2])+'. '+(+d[1])+'. · '+t[2]+' nocí · '+(B[t[3]]||'')+' · '+(A[t[4]]||t[4]);
var hb=document.querySelector('.hbuy');if(hb){hb.querySelector('small').textContent='Termín, který hledáš';hb.querySelector('b').textContent=pr;hb.querySelector('span').textContent='za osobu · '+inf;var a=hb.querySelector('a.go');if(a){a.href=t[7];a.textContent='Na nabídku u '+(P[t[6]]||'cestovky')+' →';a.dataset.v=t[5];}}
document.getElementById('stkp').textContent=pr;document.getElementById('stkt').textContent=inf;var sa=document.querySelector('.stkb');if(sa)sa.href=t[7];})();</script>
${TRACK}
</body></html>`;
}

function hubPage(hb) {
  const c = hb.c, groups = [...groupBy(hb.list, (x) => (x.r ? x.r.name : x.h.loc || 'Ostatní')).entries()].sort((a, b) => b[1].length - a[1].length);
  const title = `Hotely ${c.loc}: ${hb.list.length} hotelů s cenami a vývojem ceny | Lovec dovolených`;
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(`Všechny hotely ${c.loc}, které teď prodávají cestovky: ceny zájezdů, hodnocení hostů a vývoj ceny den po dni. Aktualizováno každé 2 hodiny.`)}">
<link rel="canonical" href="${SITE}${hb.url}"><meta property="og:image" content="${SITE}/og.png"><link rel="icon" href="/icon-192.png?v=2"><link rel="stylesheet" href="/seo.css"></head><body>
<header class="top"><a class="brand" href="/"><img src="/icon-192.png?v=2" alt="" width="34" height="34">Lovec dovolených</a><a class="app" href="/">Dnešní tucet →</a></header>
<main class="w"><nav class="bc"><a href="/">Lovec dovolených</a> › <a href="/hotely/">Hotely</a> › <span>${esc(c.short || c.name)}</span></nav>
<h1>Hotely ${esc(c.loc)}</h1><p class="sub">${hb.list.length} hotelů s aktuálními cenami · <a href="${c.url}">dovolená ${esc(c.loc)}</a></p>
${groups.map(([g, a]) => `<section><h2>${esc(g)}</h2><div class="hl2">${a.sort((p, q) => hScore(q) - hScore(p)).map((x) => `<a href="${x.url}"><b>${esc(x.h.name)}</b> ${starsHtml(x.h.stars)}<small>${x.h.rating ? `${rt(x.h.rating)}/10 · ` : ''}od ${kc(Math.min(...x.S.map((t) => t.price)))}</small></a>`).join('')}</div></section>`).join('\n')}
</main><footer class="ft"><p><a href="/">Dnešní tucet</a> · <a href="/dovolena/">Všechny destinace</a> · <a href="/hotely/">Hotely</a></p><p>Nejsme cestovní kancelář. Ukazujeme nabídky partnerů, nakupuješ přímo u nich.</p></footer>${TRACK}</body></html>`;
}

function hubIndex() {
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Hotely: ceny zájezdů a vývoj ceny podle destinací | Lovec dovolených</title><meta name="description" content="${HP.length} hotelů od českých cestovek s aktuální cenou zájezdu, srovnáním cestovek a vývojem ceny den po dni.">
<link rel="canonical" href="${SITE}/hotely/"><link rel="icon" href="/icon-192.png?v=2"><link rel="stylesheet" href="/seo.css"></head><body>
<header class="top"><a class="brand" href="/"><img src="/icon-192.png?v=2" alt="" width="34" height="34">Lovec dovolených</a><a class="app" href="/">Dnešní tucet →</a></header>
<main class="w"><nav class="bc"><a href="/">Lovec dovolených</a> › <span>Hotely</span></nav><h1>Hotely</h1><p class="sub">${HP.length} hotelů s cenou a historií ceny · aktualizováno ${esc(genTime)}</p>
<div class="hl2">${HUBS.sort((a, b) => b.list.length - a.list.length).map((hb) => `<a href="${hb.url}"><b>${esc(hb.c.name)}</b><small>${hb.list.length} hotelů</small></a>`).join('')}</div></main>
<footer class="ft"><p><a href="/">Dnešní tucet</a> · <a href="/dovolena/">Všechny destinace</a></p></footer>${TRACK}</body></html>`;
}

// ------------------------------------------------------------ Ranní zásilka pro Studio: hotely s největším poklesem ceny
// Pro každý: data pro natáčecí stránku, tahák (3 fakta + hláška), popisek, příspěvek do skupiny, zpráva do WhatsApp kanálu.
// Vzdálenost od pláže z popisu cestovky: { t: text, m: metry (0 = přímo u pláže) } nebo null
function beachInfo(txt) {
  const p = String(txt || '');
  if (/přímo (na|u) (\S+ ){0,2}(pláž|moř)|na břehu moře|v první lini|beachfront/i.test(p)) return { t: 'přímo u pláže', m: 0 };
  const m = p.match(/(\d[\d\s,.]*)\s?(m|metr\w*|km)\s+od (pláže|moře)/i) || p.match(/od (pláže|moře)[^.\d]{0,25}?(\d[\d\s,.]*)\s?(m|km)\b/i);
  if (!m) return null;
  const num = m[1] && /\d/.test(m[1]) ? m[1] : m[2], unit = m[1] && /\d/.test(m[1]) ? m[2] : m[3];
  let v = parseFloat(String(num).replace(/\s/g, '').replace(',', '.')); if (!isFinite(v)) return null;
  if (/^km/i.test(unit)) v *= 1000;
  return { t: v >= 1000 ? `${String(Math.round(v / 100) / 10).replace('.', ',')} km od pláže` : `${Math.round(v)} m od pláže`, m: Math.round(v) };
}
function zasilka() {
  const MORAVA = new Set(['OSR', 'BRQ', 'VIE', 'BTS', 'KTW']);
  const SHORT = { 'Spojené arabské emiráty': 'Emiráty', 'Dominikánská republika': 'Dominikána', 'Kanárské ostrovy': 'Kanáry', 'Kapverdské ostrovy': 'Kapverdy' };
  const KEY = (co) => fold(SHORT[co] || co).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 10);
  const best = new Map();
  for (const o of M.o) {
    const hist = o[10]; if (!hist || hist.length < 5 || !(o[6] > 0) || o[2] < minDep) continue;
    const win = hist.slice(-8, -1), was = Math.max(...win), now0 = hist[hist.length - 1];
    const drop = was - now0, pct = drop / was;
    if (drop < 1500 || pct < 0.07 || now0 !== o[6]) continue;
    const h = byGid.get(M.h[o[0]][0]); if (!h) continue;
    // Jen hotely u moře: daleko od pláže pryč, přímo u pláže nahoru, neznámé mírně dolů
    const bi = beachInfo(((dfiles[h.co] && dfiles[h.co].h[h.gid]) || {}).p);
    if (bi && bi.m > 300) continue;
    const bmul = !bi ? 0.75 : bi.m <= 150 ? 1.5 : 1;
    const score = bmul * drop * (1 + (h.stars >= 4 ? 0.3 : 0) + (h.rating >= 8 ? 0.2 : 0)) * (MORAVA.has(o[4]) ? 1.6 : 1);
    const cur = best.get(h.gid);
    if (!cur || score > cur.score) best.set(h.gid, { h, o, drop, was, pct, score, days: Math.min(7, hist.length - 1), hist: hist.slice(-14) });
  }
  const seenN = new Set();
  let list = [...best.values()].sort((a, b) => b.score - a.score).filter((x) => { const k = slug(x.h.name); if (seenN.has(k)) return false; seenN.add(k); return true; });
  const mor = list.filter((x) => MORAVA.has(x.o[4])).slice(0, 2);
  const cheap = list.filter((x) => x.o[6] <= 25000).sort((a, b) => b.pct - a.pct).slice(0, 3);
  list = [...new Set([...list.slice(0, 5), ...cheap, ...mor])].slice(0, 10);
  const dny = (d) => (d === 1 ? 'den' : d < 5 ? 'dny' : 'dní');
  const QUIPS = [
    (x) => `Cestovka asi zapomněla, kolik to stálo minulý týden.`,
    (x) => `${x.h.stars >= 5 ? 'Pět hvězd' : x.h.stars >= 4 ? 'Čtyři hvězdy' : 'Slušný hotel'} za cenu, za kterou jinde máte výhled na parkoviště.`,
    (x) => `Na fotce bazén vypadá obrovský. Je to širokoúhlý objektiv. Ale za tuhle cenu bych neremcal.`,
    (x) => `Neříkám, že to musíte koupit. Jen říkám, že minulý týden to bylo o ${kc(x.drop)} dražší.`,
    (x) => `Tohle je ta chvíle, kdy se vyplatí mít šéfa, který vám dá dovolenou.`,
    (x) => `Zlevnilo to víc než moje odhodlání chodit do posilovny.`,
  ];
  const BRD = (b) => BOARD[b] || 'strava dle nabídky';
  const items = list.map((x, i) => {
    const { h, o } = x, air = AIRPORTS[o[4]], dep = o[2], n = o[3], price = o[6];
    const co = SHORT[h.co] || h.co, place = h.loc && h.loc !== h.co ? `${h.loc}, ${co}` : co;
    const hp = HPG.get(h.gid), page = hp ? SITE + hp.url : `${SITE}/#hotel-${encodeURIComponent(h.gid)}`;
    const go = `${SITE}/api/go?f=${slug(h.co)}&k=${encodeURIComponent(o[8])}&s=zasilka`;
    const det = (dfiles[h.co] && dfiles[h.co].h[h.gid]) || {};
    const gal = (det.g && det.g.length ? det.g : [h.img]).filter(Boolean).slice(0, 8);
    const kw = KEY(h.co), mor = MORAVA.has(o[4]);
    const nn = `${n} ${n === 1 ? 'noc' : n < 5 ? 'noci' : 'nocí'}`;
    const term = `${dfmt(dep)}–${dfmt(addDays(dep, n || 7))}, ${nn}, ${BRD(o[5])}, odlet ${air ? air.name : o[4]}`;
    const facts = [
      `Za ${x.days} ${dny(x.days)} −${kc(x.drop)} (z ${kc(x.was)} na ${kc(price)} za osobu)`,
      term,
      (() => { const bi = beachInfo(det.p); return bi ? `Pláž: ${bi.t} (podle popisu cestovky)` : 'Pláž: v popisu není, ověř na satelitu'; })(),
      h.rating ? `Hosté ${String(h.rating).replace('.', ',')}/10${h.reviews > 1 ? `, ${h.reviews} hodnocení` : ''}` : `${'★'.repeat(Math.round(h.stars) || 0)} ${place}`,
    ];
    const quip = QUIPS[(i + h.gid.length) % QUIPS.length](x);
    const hook = `Za ${x.days} ${dny(x.days)} −${Math.round(x.drop / 100) / 10} tisíc`.replace('.', ',');
    const caption = `${h.name} ${'★'.repeat(Math.round(h.stars) || 0)} | ${place}\nZa ${x.days} ${dny(x.days)} zlevnil o ${kc(x.drop)} na ${kc(price)} za osobu.\n${term}.\n\n${quip}\n\n👉 Napiš ${kw} a pošlu ti odkaz. Nebo ho najdeš ve skupině Lovec dovolených.\n#dovolena #${fold(co).replace(/[^a-z]/g, '')} #lovecdovolenych${mor ? ' #ostrava #morava' : ''}`;
    const group = `🎯 Lovcův úlovek: ${h.name} ${'★'.repeat(Math.round(h.stars) || 0)} (${place})\n\n📉 Za ${x.days} ${dny(x.days)} spadl o ${kc(x.drop)}: z ${kc(x.was)} na ${kc(price)} za osobu.\n🗓️ ${term}.\n${h.rating ? `⭐ Hosté ${String(h.rating).replace('.', ',')}/10\n` : ''}\n${quip}\n\nVývoj ceny a další termíny: ${page}\nRovnou na nabídku: ${go}\n\nBrali byste? 👇`;
    const wa = `📉 ${h.name}, ${co}: −${kc(x.drop)} za ${x.days} ${dny(x.days)}, teď ${kc(price)}/os.\n${dfmt(dep)}, ${nn}, ${air ? air.name : o[4]}\n${go}`;
    return { i, gid: h.gid, name: h.name, stars: Math.round(h.stars) || 0, place, co, rating: h.rating, drop: x.drop, was: x.was, price, days: x.days, hist: x.hist,
      dep, nights: n, board: BRD(o[5]), ll: det.ll || null, pn: PARTNER[o[1]] || '', beach: (beachInfo(det.p) || {}).t || null, check: x.pct > 0.3, air: air ? air.city : o[4], morava: mor, gal, page, go, hook, facts, quip, caption, group, wa, kw };
  });
  return { gen: genTime, items };
}
const ZAS = zasilka();

// Lovcův žebříček / Lovecký systém: výběr z celé nabídky ve 4 režimech (veřejné /zebricek.json)
//  f1 nejvíc za peníze · f2 zlevnilo · f3 vyplatí se připlatit · f4 first minute
function zebricek() {
  const H32 = (str) => { let h = 0; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const zas = new Map((ZAS.items || []).map((z) => [z.gid, z]));
  const FMY = now.getUTCFullYear() + (now.getUTCMonth() >= 6 ? 1 : 0), FM_FROM = `${FMY}-06-01`, FM_TO = `${FMY}-09-30`;
  const MLOC = ['v lednu', 'v únoru', 'v březnu', 'v dubnu', 'v květnu', 'v červnu', 'v červenci', 'v srpnu', 'v září', 'v říjnu', 'v listopadu', 'v prosinci'];
  const okT = (t) => t.n >= 5 && t.n <= 14 && t.dep >= minDep && t.url && t.k && ['AI', 'UAI', 'FB', 'HB'].includes(t.board);
  const pickBest = (S) => {
    const cheap = S.reduce((m, t) => (t.price / t.n < m.price / m.n ? t : m), S[0]);
    const lim = cheap.price / cheap.n * (1 + PREF_TOL);
    return S.filter((t) => t.price / t.n <= lim).reduce((m, t) => (pval(t.p) > pval(m.p) || (pval(t.p) === pval(m.p) && t.price / t.n < m.price / m.n) ? t : m), cheap);
  };
  // cena za noc proti okolí ve STEJNÉM MĚSÍCI (duben se nesrovnává s prosincem)
  const MP = new Map();
  {
    const acc = new Map(), add = (k, v) => { if (!acc.has(k)) acc.set(k, []); acc.get(k).push(v); };
    for (const x of HP) {
      const st = Math.round(x.h.stars), area = x.r ? x.r.slug : x.c.slug, mm = new Map();
      for (const t of x.S) { if (!okT(t)) continue; const m = t.dep.slice(0, 7), v = t.price / t.n; if (!mm.has(m) || v < mm.get(m)) mm.set(m, v); }
      for (const [m, v] of mm) { add(`${area}|${st}|${m}`, v); add(`c:${x.c.slug}|${st}|${m}`, v); }
    }
    for (const [k, a] of acc) if (a.length >= 5) MP.set(k, median(a));
  }
  const build = (x, fm) => {
    const h = x.h, st = Math.round(h.stars) || 0, bi = beachInfo(x.det.p);
    if (bi && bi.m > 300) return null;
    const S = x.S.filter((t) => okT(t) && (fm ? t.dep >= FM_FROM && t.dep <= FM_TO : t.dep < FM_FROM));
    if (!S.length) return null;
    const best = pickBest(S);
    const bm = best.dep.slice(0, 7);
    const peer = MP.get(`${x.r ? x.r.slug : x.c.slug}|${st}|${bm}`) || MP.get(`c:${x.c.slug}|${st}|${bm}`);
    const under = peer ? Math.round((peer - best.price / best.n) / peer * 100) : 0;
    const v = hotelVerdict(x);
    const z = zas.get(h.gid);
    let drop = z && z.price === best.price ? z.drop : 0;
    if (!drop && !fm && v && v.n >= 5 && v.chg < 0 && (v.c === 'ok' || v.c === 'ok2')) drop = -v.chg;
    if (drop < 300) drop = 0;
    let sc = 38 + Math.max(-30, Math.min(45, under)) * 0.55;
    if (h.rating) sc += (h.rating - 7.6) * 8 * Math.min(1, (h.reviews || 1) / 15 + 0.2); else sc -= 3;
    sc += bi ? (bi.m === 0 ? 9 : 4) : 0;
    sc += (st - 3) * 3 + (best.board === 'AI' || best.board === 'UAI' ? 3 : 0);
    if (drop) sc += Math.min(10, drop / best.price * 60);
    sc += Math.max(-2, Math.min(3, (pval(best.p) - 2.7) * 2)); // drobné zvýhodnění lépe platících partnerů (jen při téměř shodě)
    const parts = new Set(S.map((t) => t.p));
    const cheapOther = S.filter((t) => t.p !== best.p && t.n === best.n).reduce((m, t) => Math.min(m, t.price), Infinity);
    // hláška (hlavní věta) + body „proč“ – kategorie se neopakují
    const P = [], pick = (a) => a[H32(h.gid + a[0]) % a.length];
    if (under >= 25 && st >= 5) P.push(['u', pick(['Pět hvězd za cenu tří.', 'Pět hvězd. Cena jak za čtyři. Bere se.', 'Luxus za cenu průměru.'])]);
    else if (under >= 40) P.push(['u', pick(['Skoro o polovinu levnější než sousedi. Stejné moře.', 'Za noc o půlku míň než okolí. A není to díra.'])]);
    else if (under >= 25) P.push(['u', pick(['O čtvrtinu levnější než sousedi. Stejné moře.', 'Výrazně levnější než okolí. A není to díra.'])]);
    else if (under >= 10) P.push(['u', pick(['Levnější než okolí. Pěkně.', 'Za tuhle cenu v okolí nic lepšího nenajdeš.'])]);
    if (drop) P.push(['d', `Za týden spadl o ${kc(drop)}.`]);
    if (h.rating >= 9 && h.reviews >= 5) P.push(['r', pick(['Hosté dávají devítku. To se nedává jen tak.', 'Hodnocení přes devět. Lidi se odsud nechtějí vracet.'])]);
    else if (h.rating >= 8.5 && h.reviews >= 5) P.push(['r', pick(['Hosté ho chválí.', 'Lidi se sem vracejí.'])]);
    if (bi && bi.m === 0) P.push(['b', pick(['Z lehátka rovnou do moře.', 'Pláž za plotem.', 'Moře přímo pod hotelem.'])]);
    else if (bi) P.push(['b', 'K moři pár kroků.']);
    if (!P.length) P.push(['a', best.board === 'AI' || best.board === 'UAI' ? 'Všechno v ceně. Peněženku necháš na pokoji.' : 'Solidní volba za rozumné peníze.']);
    const W = [], mi = +best.dep.slice(5, 7) - 1;
    const ck = CLIMA[(x.r && x.r.dk) || CLIMA_C[x.c.slug]], ti = CLIMA_M.indexOf(mi), tmp = ck && ti >= 0 ? ck.temps[ti] : null;
    const ppn = Math.round(best.price / best.n / 10) * 10;
    if (under >= 15) W.push(['u', pick([`Sousedi se stejnými hvězdami chtějí za noc o ${Math.min(under, 60)} % víc. Moře mají stejné.`, `Za noc o ${Math.min(under, 60)} % levnější než okolní ${st ? st + 'hvězdičkové' : ''} hotely. Tohle hledám.`])]);
    if (drop) W.push(['d', `Za poslední týden zlevnil o ${kc(drop)}. Takhle to dlouho nevydrží.`]);
    else if (!fm && v && v.n >= 5 && v.c === 'ok') W.push(['d', `Levněji jsem ho za ${v.n} dní hlídání neviděl.`]);
    if (h.rating >= 8.5 && h.reviews >= 5) W.push(['r', `Hosté mu dávají ${rt(h.rating)} z 10. Lidi, co tam byli, nelžou.`]);
    if (cheapOther < Infinity && cheapOther > best.price) W.push(['p', `Prodává ho víc cestovek. Stejně dlouhý pobyt jinde vyjde i o ${kc(cheapOther - best.price)} dráž.`]);
    else if (parts.size > 1) W.push(['p', parts.size === 2 ? 'Prodávají ho dvě cestovky. Porovnal jsem obě.' : `Prodávají ho ${parts.size} cestovky. Porovnal jsem všechny.`]);
    if (fm && S.length >= 4) { const nS = S.length; W.push(['f', `Na léto má ${nS} ${pl(nS, 'termín', 'termíny', 'termínů')}. Teď si vybíráš ty, za měsíc zbytek.`]); }
    if (tmp && tmp >= 22 && (mi <= 2 || mi >= 10)) W.push(['t', `${MLOC[mi].charAt(0).toUpperCase() + MLOC[mi].slice(1)} tam bývá ${tmp} °C. Doma budeš škrábat okna.`]);
    if (bi && bi.m === 0) W.push(['b', pick(['Ráno z pokoje rovnou na pláž. Žádné přecházení silnice.', 'Pláž hned za hotelem. Ručník neneseš ani sto metrů.'])]);
    if (best.board === 'AI' || best.board === 'UAI') W.push(['a', `Vychází to na ${kc(ppn)} za noc i s letenkou a jídlem. Doma utratíš víc.`]);
    // krátké štítky do „systému“
    const tg = [];
    if (under >= 10) tg.push(['g', `−${Math.min(under, 60)} % VS OKOLÍ`]);
    if (drop) tg.push(['g', `↓ ${kc(drop).toUpperCase()}`]);
    if (h.rating >= 8 && h.reviews >= 5) tg.push(['g', `HOSTÉ ${rt(h.rating)}`]); else if (h.rating >= 7 && h.reviews >= 5) tg.push(['n', `HOSTÉ ${rt(h.rating)}`]);
    if (bi && bi.m === 0) tg.push(['n', 'PLÁŽ U HOTELU']); else if (bi) tg.push(['n', `PLÁŽ ${bi.m} M`]);
    if (tmp && tmp >= 22) tg.push(['n', `☀ ${tmp} °C`]);
    if (parts.size > 1) tg.push(['n', `${parts.size}× CESTOVKA`]);
    return { g: h.gid, n: h.name, s: st, co: h.co, cs: x.c.slug, rs: x.r ? x.r.slug : '', rn: x.r ? x.r.name : (h.loc || ''), ra: h.rating || 0, rv: h.reviews || 0,
      img: (x.det.g && x.det.g[0]) || h.img || '', u: x.url, d: best.dep, ni: best.n, b: BOARD[best.board] || '', bk: best.board, a: (AIRPORTS[best.air] || {}).city || best.air, p: best.price, pn: PARTNER[best.p] || '',
      go: `/api/go?f=${slug(h.co)}&k=${encodeURIComponent(best.k)}&s=${fm ? 'sys-fm' : 'sys'}`, un: under, dr: drop, i: Math.max(1, Math.min(98, Math.round(sc))),
      kod: 'LD' + String(H32(h.gid) % 90000 + 10000), bm: bi ? bi.m : -1, tp: tmp || 0, np: parts.size, pp: Math.round(best.price / best.n), c: P[0][1], w: W.filter((e) => e[0] !== P[0][0]).map((e) => e[1]).slice(0, 3), tg: tg.slice(0, 4), fm: fm ? 1 : 0 };
  };
  const all = [], allFm = [];
  for (const x of HP) { const r = build(x, false); if (r) all.push(r); const f = build(x, true); if (f) allFm.push(f); }
  const rescale = (a) => { a.sort((p, q) => q.i - p.i || p.p - q.p); const L = a.length; a.forEach((r, k) => { r.i = Math.round(98 - 58 * Math.sqrt(k / Math.max(1, L - 1))); }); return a; };
  rescale(all); rescale(allFm);
  const out = [], idx = new Map(), M = { f1: [], f2: [], f3: [], f4: [] };
  const put = (r, m) => { const key = r.g + (r.fm ? '|fm' : ''); if (!idx.has(key)) { idx.set(key, out.length); out.push(r); } M[m].push(idx.get(key)); };
  all.slice(0, 600).forEach((r) => put(r, 'f1'));
  all.filter((r) => r.dr > 0).sort((a, b) => b.dr / b.p - a.dr / a.p).slice(0, 150).forEach((r) => put(r, 'f2'));
  // f3: vyplatí se připlatit – skvěle hodnocený hotel jen o kousek dráž než slabě hodnocený soused
  const ups = [];
  const byRes = groupBy(all.filter((r) => r.rs || r.cs), (r) => r.rs || 'c:' + r.cs);
  for (const [, a] of byRes) {
    for (const A of a) {
      if (!(A.ra >= 8.5 && A.rv >= 5)) continue;
      let B = null;
      for (const b of a) {
        if (b === A || !(b.ra > 0 && b.ra <= 7.9 && b.rv >= 3) || Math.abs(b.s - A.s) > 1 || b.ni !== A.ni) continue;
        const d = A.p - b.p; if (d <= 0 || d > b.p * 0.2) continue;
        if (!B || d < A.p - B.p) B = b;
      }
      if (B) ups.push({ A, B, d: A.p - B.p, gain: (A.ra - B.ra) / ((A.p - B.p) / A.p * 100 + 1) });
    }
  }
  ups.sort((p, q) => q.gain - p.gain).slice(0, 150).forEach(({ A, B, d }) => {
    A.up = { n: B.n, d, r: B.ra, p: B.p };
    A.w = [`Kousek vedle je ${B.n} o ${kc(d)} levnější. Jenže tam hosté dávají ${rt(B.ra)}, tady ${rt(A.ra)}. Za těch pár korun bych nešetřil.`, ...A.w].slice(0, 3);
    put(A, 'f3');
  });
  allFm.slice(0, 300).forEach((r) => put(r, 'f4'));
  let nT = 0, nH = 0; const PS = new Set(); for (const S of termsBy.values()) { nT += S.length; nH++; for (const t of S) PS.add(t.p); }
  return { gen: genTime, st: { t: nT, h: nH, p: PS.size, pn: [...PS].map((p) => PARTNER[p] || p) }, fmFrom: FM_FROM, fmY: FMY, rows: out, m: M };
}
const ZEB = zebricek();

// ------------------------------------------------------------ zápis
await rm(OUT, { recursive: true, force: true });
for (const p of PAGES) { meta(p); }
for (const p of PAGES) {
  const dir = OUT + p.url.replace(/^\//, '');
  await mkdir(dir, { recursive: true });
  await writeFile(dir + 'index.html', page(p));
}
await mkdir(OUT + 'dovolena/', { recursive: true });
await writeFile(OUT + 'dovolena/index.html', indexPage());
for (const x of HP) { const dir = OUT + x.url.replace(/^\//, ''); await mkdir(dir, { recursive: true }); await writeFile(dir + 'index.html', hotelPage(x)); }
for (const hb of HUBS) { const dir = OUT + hb.url.replace(/^\//, ''); await mkdir(dir, { recursive: true }); await writeFile(dir + 'index.html', hubPage(hb)); }
await mkdir(OUT + 'hotely/', { recursive: true });
await writeFile(OUT + 'hotely/index.html', hubIndex());
const urls = ['/', '/dovolena/', ...PAGES.map((p) => p.url), '/hotely/', ...HUBS.map((h) => h.url), ...HP.map((x) => x.url)];
await writeFile(OUT + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${todayS}</lastmod><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>\n`);
const kinds = {}; PAGES.forEach((p) => (kinds[p.kind] = (kinds[p.kind] || 0) + 1));
kinds.hotel = HP.length; kinds.hub = HUBS.length + 1;
console.log(`SEO: ${PAGES.length + 1} stránek`, kinds);
await writeFile(OUT + 'seo-report.txt', `SEO ${now.toISOString()}: ${PAGES.length + 1} stránek ${JSON.stringify(kinds)}\n` + PAGES.map((p) => `${p.url} ${p.st.hotels.size}h ${p.st.terms}t od ${p.st.cheapest ? p.st.cheapest.price : '-'}`).join('\n'));
await mkdir(OUT + 'studio-data', { recursive: true });
await writeFile(OUT + 'studio-data/zasilka.json', JSON.stringify(ZAS));
await writeFile(OUT + 'zebricek.json', JSON.stringify(ZEB));
// Prověrka hotelu (Studio): adresy hotelových stránek a orientační teploty podle měsíce
{
  const hp = {}; for (const x of HP) hp[x.h.gid] = x.url;
  const clima = {};
  for (const [cs, code] of Object.entries(CLIMA_C)) {
    const d = CLIMA[code]; if (!d || !d.temps) continue;
    const t = Array(13).fill(null); CLIMA_M.forEach((m, i) => { t[m + 1] = d.temps[i]; }); clima[cs] = t;
  }
  await writeFile(OUT + 'studio-data/proverka.json', JSON.stringify({ gen: genTime, hp, clima }));
}
console.log(`SEO: ranní zásilka ${ZAS.items.length} hotelů`);
