// Lovec dovolených – stažení a sjednocení XML feedů partnerů (Dovolená.cz, Invia.cz).
//
//   node convert.mjs            -> stáhne všechny feedy z feeds.json do raw/<partner>/ a převede
//   node convert.mjs --local    -> převede jen to, co už leží v raw/
//
// Výstup (out/):
//   offers.xml   – 1 <offer> = 1 termín u 1 partnera (pro importer v Next.js, recordElement "offer")
//   hotels.xml   – 1 <hotel> = sloučený hotel napříč partnery, nejlevnější termín u každého partnera
//   data.json    – kompaktní data pro statický web
//   report.txt   – počty, chyby, nenamapované hodnoty
//
// Affiliate odkazy přebíráme z feedů beze změny – už obsahují naše ID (Dovolená: cid, Invia: aid).

import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';
import { createHash } from 'node:crypto';
import { fetchCJ, CJ_PARTNER } from './cj.mjs';

const HERE = new URL('.', import.meta.url).pathname;
const OUT = HERE + 'out/';
const cfg = JSON.parse(await readFile(HERE + 'feeds.json', 'utf8'));
const LOCAL = process.argv.includes('--local');

// ------------------------------------------------------------ číselníky
const BOARD = {
  'bez stravy': 'RO', 'snídaně': 'BB', 'polopenze': 'HB', 'polopenze s nápoji': 'HB', 'večeře': 'HB',
  'plná penze': 'FB', 'all inclusive': 'AI', 'light all inclusive': 'AI', 'ultra all inclusive': 'UAI',
};
const AIRPORT = {
  'praha': 'PRG', 'brno': 'BRQ', 'ostrava': 'OSR', 'pardubice': 'PED', 'karlovy vary': 'KLV', 'české budějovice': 'JCL',
  'vídeň': 'VIE', 'bratislava': 'BTS', 'košice': 'KSC', 'katovice': 'KTW', 'katowice': 'KTW', 'krakov': 'KRK',
  'vratislav': 'WRO', 'varšava': 'WAW', 'budapešť': 'BUD', 'salzburg': 'SZG', 'graz': 'GRZ', 'mnichov': 'MUC',
  'berlín': 'BER', 'drážďany': 'DRS', 'frankfurt nad mohanem': 'FRA',
};
const TRANSPORT = { 'letecky': 'flight', 'autobusem': 'bus', 'autobus': 'bus', 'vlastní': 'own', 'vlastní doprava': 'own', 'vlakem': 'train' };
const unknown = { board: new Set(), airport: new Set(), transport: new Set() };
const mapBoard = (s) => { if (!s) return; const v = BOARD[s.toLowerCase()]; if (!v) unknown.board.add(s); return v; };
const mapAirport = (s) => { if (!s) return; const v = AIRPORT[s.toLowerCase()]; if (!v) unknown.airport.add(s); return v; };
const mapTransport = (s) => { if (!s) return; const v = TRANSPORT[s.toLowerCase()]; if (!v) unknown.transport.add(s); return v ?? s; };

// ------------------------------------------------------------ pomocné
const parser = new XMLParser({
  ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#t',
  isArray: (n) => ['hotel', 'offer', 'image', 'photo', 'review', 'airport', 'type'].includes(n),
  parseTagValue: false, trimValues: true, processEntities: true, htmlEntities: true,
});
const txt = (v) => { if (Array.isArray(v)) v = v[0]; const s = v == null ? undefined : typeof v === 'object' ? v['#t'] : v; return s == null ? undefined : String(s).trim() || undefined; };
const num = (v) => { const s = txt(v); if (!s) return; const n = Number(s.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nightsBetween = (a, b) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : undefined);
const stripHtml = (h) => (h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const fold = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function perex(html) {
  const t = stripHtml(html).replace(/^Popis\s+Popis ubytování\s*/i, '').replace(/^Popis\s*/i, '');
  if (t.length <= 260) return t;
  const cut = t.slice(0, 260), dot = cut.lastIndexOf('. ');
  return dot > 120 ? cut.slice(0, dot + 1) : cut.trim() + '…';
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------ stažení
async function download(partner) {
  const p = cfg[partner];
  await mkdir(`${HERE}raw/${partner}`, { recursive: true });
  const queue = [...p.feeds], log = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let f; (f = queue.shift()); ) {
      const url = p.base + f.id + (p.suffix || '');
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const r = await fetch(url, { headers: { 'user-agent': 'CervenyPomeranc-feed/1.0' } });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const xml = await r.text();
          if (!/<(hotels|offers)[\s>]/.test(xml)) throw new Error('neočekávaný obsah');
          await writeFile(`${HERE}raw/${partner}/${f.name}.xml`, xml);
          console.log(`✓ ${partner}/${f.name} ${(xml.length / 1048576).toFixed(1)} MB`);
          break;
        } catch (e) {
          console.warn(`✗ ${partner}/${f.name} pokus ${attempt}: ${e.message}`);
          if (attempt === 3) log.push(`${partner}/${f.name}: NESTAŽENO (${e.message}) – použije se poslední uložená verze, pokud existuje`);
          else await sleep(4000 * attempt);
        }
      }
    }
  }));
  return log;
}

async function readRaw(partner) {
  const dir = `${HERE}raw/${partner}/`;
  let files = [];
  try { files = (await readdir(dir)).filter((f) => f.endsWith('.xml')); } catch {}
  return Promise.all(files.map(async (f) => ({ name: f.replace(/\.xml$/, ''), xml: await readFile(dir + f, 'utf8') })));
}

// ------------------------------------------------------------ parsery
const hotels = new Map();  // "partner:hotelId" -> hotel
const offers = new Map();  // "partner:offerId" -> offer
const report = [];

function addHotel(key, h) { const cur = hotels.get(key); if (cur) { cur.feeds.add(h.feed); return cur; } h.feeds = new Set([h.feed]); hotels.set(key, h); return h; }

function parseDovolena(src) {
  const list = parser.parse(src.xml)?.hotels?.hotel ?? [];
  let n = 0;
  for (const h of list) {
    const hid = h['@id']; if (!hid) continue;
    const gps = txt(h.gps)?.split(',').map(Number);
    const key = 'dovolena:' + hid;
    addHotel(key, {
      key, partner: 'dovolena', pid: hid, feed: src.name,
      name: txt(h.name), stars: Math.max(0, Math.min(5, num(h.category) || 0)),
      country: txt(h.destination?.country), locality: txt(h.destination?.locality),
      lat: gps?.[0], lng: gps?.[1],
      image: txt(h.image), gallery: (h.gallery?.image ?? []).map(txt).filter(Boolean).slice(0, 8),
      rating: num(h.rating?.total), ratingScale: 5, ratingCount: num(h.rating?.count),
      url: txt(h.url), perex: perex(txt(h.description)),
    });
    for (const o of h.offers?.offer ?? []) {
      const oid = o['@id'], from = txt(o.date_from), to = txt(o.date_to), price = num(o.price), url = txt(o.url);
      if (!oid || !from || !price || !url || offers.has('dovolena:' + oid)) continue;
      const ap = txt(o.airport);
      offers.set('dovolena:' + oid, {
        key: 'dovolena:' + oid, partner: 'dovolena', hotelKey: key, from, to,
        nights: nightsBetween(from, to), price, currency: o.price?.['@currency'] || 'CZK',
        board: mapBoard(txt(o.food)), boardText: txt(o.food),
        transport: mapTransport(txt(o.transport)), airport: mapAirport(ap), airportText: ap, url,
      });
      n++;
    }
  }
  return `dovolena/${src.name}: hotely ${list.length}, nové termíny ${n}`;
}

function parseInvia(src) {
  const list = parser.parse(src.xml)?.offers?.offer ?? [];
  let n = 0;
  for (const o of list) {
    const hi = o.hotelinfo ?? {}, hid = txt(hi.id), url = txt(o.url);
    if (!hid || !url) continue;
    const key = 'invia:' + hid;
    addHotel(key, {
      key, partner: 'invia', pid: hid, feed: src.name,
      name: txt(o.hotel), stars: Math.max(0, Math.min(5, num(hi.stars) || 0)),
      country: txt(o.destination?.country), locality: txt(o.destination?.locality),
      lat: num(hi.coords?.lat), lng: num(hi.coords?.lng),
      image: txt(o.image), gallery: (o.photos?.photo ?? []).map(txt).filter(Boolean).slice(0, 8),
      url: txt(hi.url),
    });
    const from = txt(o.term?.from), to = txt(o.term?.to), price = num(o.price);
    // s_offer_id v odkazu Invie je token, který se mění; stabilní klíč skládáme z termínu
    const oid = [hid, from, to, (o.airports?.airport ?? []).map(txt)[0] || '', txt(o.food) || ''].join('|');
    if (!from || !price || offers.has('invia:' + oid)) continue;
    const aps = (o.airports?.airport ?? []).map(txt).filter(Boolean);
    offers.set('invia:' + oid, {
      key: 'invia:' + oid, partner: 'invia', hotelKey: key, from, to,
      nights: nightsBetween(from, to), price, currency: o.price?.['@currency'] || 'CZK',
      discount: num(o.discount) || undefined, termType: txt(o.termtype),
      board: mapBoard(txt(o.food)), boardText: txt(o.food),
      transport: mapTransport(txt(o.transportation)), airport: mapAirport(aps[0]), airportText: aps[0], url,
      featured: src.name === 'bomby' || undefined,
    });
    n++;
  }
  return `invia/${src.name}: nabídky ${list.length}, nové ${n}`;
}

// --- CJ (Fischer, Exim Tours, TUI, Čedok): 1 produkt = 1 termín
const ISO = { EG: 'Egypt', GR: 'Řecko', TR: 'Turecko', ES: 'Španělsko', AE: 'Spojené arabské emiráty', TN: 'Tunisko', CY: 'Kypr', BG: 'Bulharsko',
  HR: 'Chorvatsko', IT: 'Itálie', PT: 'Portugalsko', MV: 'Maledivy', MU: 'Mauricius', TH: 'Thajsko', CV: 'Kapverdské ostrovy', OM: 'Omán',
  DO: 'Dominikánská republika', MX: 'Mexiko', CU: 'Kuba', SC: 'Seychely', LK: 'Srí Lanka', ID: 'Indonésie', ME: 'Černá Hora', AL: 'Albánie',
  MT: 'Malta', MA: 'Maroko', JO: 'Jordánsko', VN: 'Vietnam', KE: 'Keňa', FR: 'Francie', AT: 'Rakousko', SK: 'Slovensko', CZ: 'Česká republika',
  DE: 'Německo', QA: 'Katar', JM: 'Jamajka', US: 'USA', SG: 'Singapur', MY: 'Malajsie', KH: 'Kambodža', IN: 'Indie', ZA: 'JAR', GB: 'Velká Británie',
  NO: 'Norsko', IS: 'Island', SI: 'Slovinsko', HU: 'Maďarsko', PL: 'Polsko', GE: 'Gruzie', BR: 'Brazílie', PH: 'Filipíny', NP: 'Nepál', AW: 'Aruba', PA: 'Panama', CN: 'Čína', LV: 'Lotyšsko', TZ: 'TZ' };
const DI = { AI: 'AI', AS: 'AI', AL: 'AI', AP: 'AI', AM: 'AI', AE: 'AI', AU: 'UAI', UL: 'UAI', BB: 'BB', HB: 'HB', HP: 'HB', FB: 'FB', FP: 'FB', SC: 'RO', RO: 'RO', OV: 'RO' };
const TUI_BOARD = { A: 'AI', U: 'UAI', P: 'AI', H: 'HB', B: 'BB', F: 'FB', N: 'RO' };
const qp = (u, k) => { const m = (u || '').match(new RegExp('[?&]' + k + '=([^&]*)')); return m ? decodeURIComponent(m[1]) : undefined; };
const ymd = (s) => (s && /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : undefined);
const COUNTRY_BY_SLUG = new Map(Object.values(ISO).map((c) => [fold(c).replace(/[^a-z0-9]+/g, '-'), c]));
const cap = (s) => (s ? s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : undefined);
function parseCJ(list) {
  let n = 0, skip = 0;
  for (const p of list) {
    const partner = CJ_PARTNER[p.advertiserId]; if (!partner) { skip++; continue; }
    const link = p.link || '', url = p.linkCode?.clickUrl || link, price = Number(p.price?.amount);
    if (!url || !(price > 0) || (p.price?.currency && p.price.currency !== 'CZK')) { skip++; continue; }
    let hid, from, to, nights, board, air, country, locality, lat, lng;
    if (partner === 'tui') {
      const m = link.match(/tui\.cz\/dovolena\/([^/]+)\/(?:([^/]+)\/)*?([^/]+)\/OfferCodeWS\/([A-Z]{3})([A-Z]{3})(\d{8})\d{4}\d{8}(\d{8})\d{4}L(\d\d)([A-Z0-9]+?)([A-Z0-9]{4})([A-Z])A\d\d/);
      if (!m) { skip++; continue; }
      const segs = link.split('/dovolena/')[1].split('/OfferCodeWS')[0].split('/');
      country = COUNTRY_BY_SLUG.get(segs[0]) || cap(segs[0]); locality = cap(segs[segs.length - 2] !== segs[0] ? segs[segs.length - 2] : undefined);
      hid = p.id; air = m[4]; from = ymd(m[6]); to = ymd(m[7]); nights = +m[8]; board = TUI_BOARD[m[11]];
    } else {
      hid = qp(link, 'HID') || p.id; from = qp(link, 'DD'); to = qp(link, 'RD'); nights = +(qp(link, 'NN') || (p.duration || '').replace(/\D+/g, '')) || nightsBetween(from, to);
      if (!from && p.travelStartDate) from = new Date(Date.parse(p.travelStartDate) + 12 * 3600e3).toISOString().slice(0, 10);
      if (!to && p.travelEndDate) to = new Date(Date.parse(p.travelEndDate) + 12 * 3600e3).toISOString().slice(0, 10);
      const di = qp(link, 'DI'); board = DI[di] || mapBoard(p.diningOptions || ''); air = p.originCity || undefined;
      country = ISO[p.destinationCountry] || p.destinationCountry; locality = p.destinationName || p.locationName;
      lat = Number(p.destinationLatitude) || undefined; lng = Number(p.destinationLongitude) || undefined;
    }
    if (country === 'Portugalsko' && lat && lat < 34) country = 'Madeira';
    if (country === 'TZ' || p.destinationCountry === 'TZ') country = lng && lng > 39 && lat > -6.6 ? 'Zanzibar' : 'Tanzanie';
    if (!from || !country) { skip++; continue; }
    const key = `${partner}:${hid}`;
    addHotel(key, {
      key, partner, pid: hid, feed: 'cj', name: (p.title || '').trim(), stars: Math.max(0, Math.min(5, Number(p.starRating) || 0)),
      country, locality, lat, lng, image: p.imageLink, gallery: [p.imageLink, ...(p.additionalImageLink || [])].filter(Boolean).slice(0, 8),
      url, perex: perex(p.description),
    });
    const okey = `${partner}:${hid}|${from}|${nights}|${board || ''}|${air || ''}`;
    if (offers.has(okey) && offers.get(okey).price <= price) continue;
    offers.set(okey, { key: okey, partner, hotelKey: key, from, to: to || undefined, nights: nights || nightsBetween(from, to), price, currency: 'CZK',
      board, boardText: p.diningOptions || undefined, transport: air ? 'flight' : undefined, airport: air, airportText: air, url });
    n++;
  }
  return `cj: produkty ${list.length}, termíny ${n}, přeskočeno ${skip}`;
}

// ------------------------------------------------------------ běh
if (!LOCAL) for (const p of ['dovolena', 'invia']) report.push(...(await download(p)));
for (const src of await readRaw('dovolena')) { try { report.push(parseDovolena(src)); } catch (e) { report.push(`dovolena/${src.name}: CHYBA ${e.message}`); } }
for (const src of await readRaw('invia')) { try { report.push(parseInvia(src)); } catch (e) { report.push(`invia/${src.name}: CHYBA ${e.message}`); } }
if (!LOCAL && process.env.CJ_TOKEN) {
  try { await mkdir(HERE + 'raw/cj', { recursive: true }); await writeFile(HERE + 'raw/cj/products.json', JSON.stringify(await fetchCJ(process.env.CJ_TOKEN))); }
  catch (e) { report.push(`cj: NESTAŽENO (${e.message.slice(0, 120)})`); }
}
try { report.push(parseCJ(JSON.parse(await readFile(HERE + 'raw/cj/products.json', 'utf8')))); } catch (e) { report.push(`cj: ${e.code === 'ENOENT' ? 'žádná data' : 'CHYBA ' + e.message}`); }

// --- sjednocení zemí a míst (partneři je píšou různě)
const CANARY = /tenerife|gran canaria|fuerteventura|lanzarote|la palma|la gomera|puerto de la cruz|playa de las americas|costa adeje|maspalomas|corralejo/i;
const BOX = { // řecké ostrovy podle souřadnic
  her: [34.8, 35.75, 23.4, 26.4], rho: [35.85, 36.5, 27.6, 28.3], kgs: [36.65, 36.95, 26.9, 27.4],
  cfu: [39.35, 39.85, 19.6, 20.15], zth: [37.6, 37.95, 20.6, 21.0],
};
for (const h of hotels.values()) {
  if (h.country === 'Španělsko' && (CANARY.test(h.locality || '') || (h.lat && h.lat < 30))) h.country = 'Kanárské ostrovy';
  if (/^zanzibar/i.test(h.country || '')) h.country = 'Zanzibar';
  if (/^indon/i.test(h.country || '')) h.country = 'Indonésie';
  if (h.locality === 'Dubai') h.locality = 'Dubaj';
  if (h.locality === h.country) h.locality = undefined;
  if (h.country === 'Řecko' && h.lat) for (const [k, b] of Object.entries(BOX)) if (h.lat >= b[0] && h.lat <= b[1] && h.lng >= b[2] && h.lng <= b[3]) h.isl = k;
}

// --- jen budoucí termíny
const today = new Date().toISOString().slice(0, 10);
const byHotel = new Map();
// nesmyslně levné nabídky s letenkou (chyba ve feedu, záloha, dětská cena) do výběru nepouštíme
const implausible = (o) => (o.airport || o.airportText) && (o.price < 2500 || o.price / (o.nights || 1) < 500);
let dropped = 0;
for (const o of offers.values()) if (o.from >= today && o.nights >= 5 && o.nights <= 40 && !(implausible(o) && ++dropped)) (byHotel.get(o.hotelKey) ?? byHotel.set(o.hotelKey, []).get(o.hotelKey)).push(o);
for (const a of byHotel.values()) a.sort((x, y) => x.price - y.price || x.from.localeCompare(y.from));

// --- sloučení stejného hotelu u různých partnerů (souřadnice do 1,5 km + shoda slova v názvu, nebo stejný název a země)
const STOP = new Set(['hotel', 'resort', 'spa', 'beach', 'club', 'the', 'and', 'by', 'suites', 'village', 'apartments', 'aparthotel', 'all', 'inclusive', 'ex', 'aqua', 'park', 'aquapark', 'palm', 'garden', 'gardens', 'collection', 'autograph', 'selection', 'level', 'mgallery', 'member', 'individuals']);
const words = (s) => new Set(fold(s).replace(/\(.*?\)/g, ' ').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)));
const minus = (a, b) => new Set([...a].filter((w) => !b.has(w)));
const km = (a, b) => { const R = 6371, dLa = (b.lat - a.lat) * Math.PI / 180, dLo = (b.lng - a.lng) * Math.PI / 180; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const live = [...byHotel.keys()].map((k) => hotels.get(k));
const ORDER = ['dovolena', 'invia', 'fischer', 'exim', 'tui', 'cedok'];
const dv = live.filter((h) => h.partner === 'dovolena'), iv = live.filter((h) => h.partner === 'invia');
// každý hotel zkusíme připojit k už zařazenému hotelu jiné cestovky ve stejné zemi; jedna skupina = max. 1 hotel od každé cestovky
const groupOf = new Map(), groupParts = new Map(), byCountry = new Map(); let matches = 0;
for (const h of live) h._w = minus(words(h.name), words(h.locality + ' ' + h.country));
for (const p of ORDER) for (const a of live.filter((h) => h.partner === p)) {
  let best = null;
  if (p !== 'dovolena') for (const b of byCountry.get(fold(a.country)) || []) {
    if (groupParts.get(groupOf.get(b.key)).has(p)) continue;
    const wa = a._w, wb = b._w, common = [...wa].filter((w) => wb.has(w)).length;
    if (!common) continue;
    const overlap = common / Math.min(wa.size, wb.size), jaccard = common / (wa.size + wb.size - common);
    if (overlap < 0.6 || jaccard < 0.4) continue;
    const geo = a.lat && b.lat ? km(a, b) : null;
    const ok = geo != null ? geo < 1.5 : fold(a.name) === fold(b.name) || (jaccard >= 0.75 && common >= 2) || (jaccard === 1 && fold(a.locality) === fold(b.locality));
    if (ok && (!best || common > best.common || (common === best.common && geo != null && best.geo != null && geo < best.geo))) best = { b, common, geo };
  }
  const g = best ? groupOf.get(best.b.key) : a.key;
  groupOf.set(a.key, g);
  if (best) { groupParts.get(g).add(p); matches++; } else groupParts.set(g, new Set([p]));
  const ck = fold(a.country); (byCountry.get(ck) ?? byCountry.set(ck, []).get(ck)).push(a);
}
const groups = new Map();
for (const h of live) { const g = groupOf.get(h.key) || h.key; (groups.get(g) ?? groups.set(g, []).get(g)).push(h); }

// ------------------------------------------------------------ výstup 1: offers.xml
const now = new Date().toISOString();
const allLive = [...byHotel.values()].flat();
let x = `<?xml version="1.0" encoding="UTF-8"?>\n<offers generated="${now}" count="${allLive.length}">\n`;
for (const [hk, arr] of byHotel) {
  const h = hotels.get(hk), gid = groupOf.get(hk) || hk;
  for (const o of arr) x += `  <offer id="${esc(o.key.replace(':', '-'))}">
    <partner>${o.partner}</partner>
    <kind>package</kind>
    <group_id>${esc(gid.replace(':', '-'))}</group_id>
    <hotel_id>${esc(h.pid)}</hotel_id>
    <hotel_name>${esc(h.name)}</hotel_name>
    <stars>${h.stars ?? ''}</stars>
    <country>${esc(h.country)}</country>
    <destination>${esc(h.locality)}</destination>
    <departure_date>${o.from}</departure_date>
    <return_date>${o.to ?? ''}</return_date>
    <nights>${o.nights ?? ''}</nights>
    <departure_airport>${o.airport ?? ''}</departure_airport>
    <departure_city>${esc(o.airportText)}</departure_city>
    <transport>${esc(o.transport)}</transport>
    <board>${o.board ?? ''}</board>
    <board_text>${esc(o.boardText)}</board_text>
    <price_per_person currency="${esc(o.currency)}">${o.price}</price_per_person>
    <discount_pct>${o.discount ?? ''}</discount_pct>
    <term_type>${esc(o.termType)}</term_type>
    <rating scale="${h.ratingScale ?? ''}">${h.rating ?? ''}</rating>
    <photo>${esc(h.image)}</photo>
    <affiliate_url>${esc(o.url)}</affiliate_url>
  </offer>\n`;
}
x += '</offers>\n';

// ------------------------------------------------------------ výstup 2: hotels.xml (sloučené)
const pick = (hs, f) => { for (const h of hs) if (h[f] != null && h[f] !== '' && !(Array.isArray(h[f]) && !h[f].length)) return h[f]; };
const merged = [...groups].map(([gid, hs]) => {
  hs.sort((a, b) => ORDER.indexOf(a.partner) - ORDER.indexOf(b.partner)); // Dovolená má popis a hodnocení
  const offs = hs.flatMap((h) => byHotel.get(h.key)).sort((a, b) => a.price - b.price);
  return {
    gid: gid.replace(':', '-'), hs, offs,
    name: pick(hs, 'name'), stars: pick(hs, 'stars'), country: pick(hs, 'country'), locality: pick(hs, 'locality'),
    lat: pick(hs, 'lat'), lng: pick(hs, 'lng'), image: pick(hs, 'image'), gallery: pick(hs, 'gallery') ?? [],
    rating: pick(hs, 'rating'), ratingScale: pick(hs, 'ratingScale'), ratingCount: pick(hs, 'ratingCount'), perex: pick(hs, 'perex'),
  };
});
let y = `<?xml version="1.0" encoding="UTF-8"?>\n<hotels generated="${now}" count="${merged.length}">\n`;
for (const m of merged) {
  const prices = m.offs.map((o) => o.price);
  y += `  <hotel id="${esc(m.gid)}">
    <name>${esc(m.name)}</name>
    <stars>${m.stars ?? ''}</stars>
    <country>${esc(m.country)}</country>
    <destination>${esc(m.locality)}</destination>
    <gps lat="${m.lat ?? ''}" lng="${m.lng ?? ''}"/>
    <rating scale="${m.ratingScale ?? ''}" count="${m.ratingCount ?? ''}">${m.rating ?? ''}</rating>
    <perex>${esc(m.perex)}</perex>
    <photo>${esc(m.image)}</photo>
    <gallery>${m.gallery.map((g) => `<image>${esc(g)}</image>`).join('')}</gallery>
    <terms count="${m.offs.length}" price_min="${Math.min(...prices)}" price_max="${Math.max(...prices)}"/>
${m.hs.map((h) => { const c = byHotel.get(h.key)[0]; return `    <partner name="${h.partner}" hotel_id="${esc(h.pid)}" terms="${byHotel.get(h.key).length}">
      <cheapest departure_date="${c.from}" nights="${c.nights ?? ''}" airport="${c.airport ?? esc(c.airportText ?? '')}" board="${c.board ?? ''}" price_per_person="${c.price}"/>
      <affiliate_url>${esc(c.url)}</affiliate_url>
      <hotel_url>${esc(h.url)}</hotel_url>
    </partner>\n`; }).join('')}  </hotel>\n`;
}
y += '</hotels>\n';

// ------------------------------------------------------------ výstup 3: data pro web (out/web/)
// main.json  – výběr termínů pro výpis (malý, načítá se hned)
// d/<země>.json – detail: popisy, galerie, všechny termíny a affiliate odkazy (načítá se při otevření nabídky)
// state/prices.json – historie cen po dnech (kvůli „cena klesla“ a „nové“); commituje se do repa
await mkdir(OUT, { recursive: true });
const STATE = HERE + 'state/prices.json';
let state = {};
try { state = JSON.parse(await readFile(STATE, 'utf8')); } catch {}
const firstRun = !Object.keys(state).length;
const day = today.replace(/-/g, '');
const nextState = {};
for (const o of allLive) {
  const st = state[o.key] || { f: firstRun ? '00000000' : day, h: [] };
  const h = st.h.filter((p) => p[0] !== +day);
  h.push([+day, o.price]);
  nextState[o.key] = { f: st.f, h: h.slice(-14) };
}
const slug = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ostatni';
const SPECIAL = [ // okna, ze kterých chceme mít ve výpisu vždy nejlevnější termín každého hotelu
  ['2026-12-19', '2027-01-01'], ['2027-01-29', '2027-03-08'], ['2027-07-01', '2027-07-15'], ['2027-08-01', '2027-09-30'],
];
const okeyOf = (o) => o.partner[0] + createHash('sha1').update(o.key).digest('base64url').slice(0, 8);
const hotelsOut = [], rows = [], detail = {};
merged.forEach((m, hi) => {
  const hs = m.hs[0];
  const isl = m.hs.map((h) => h.isl).find(Boolean);
  hotelsOut.push([m.gid, m.name, m.stars || 0, m.country || '', m.locality || '', m.rating != null ? Math.round(m.rating / (m.ratingScale || 10) * 100) / 10 : 0,
    m.ratingCount || 0, m.image || '', [...new Set(m.hs.map((h) => h.partner[0]))].join(''), isl || '']);
  // výběr termínů do main.json
  const pickSet = new Set();
  const add = (o) => o && pickSet.add(o);
  const offs = m.offs;
  add(offs[0]);
  for (const p of ORDER) add(offs.find((o) => o.partner === p));
  const months = new Map(); for (const o of offs) { const k = o.from.slice(0, 7); if (!months.has(k)) months.set(k, o); }
  [...months.values()].slice(0, 6).forEach(add);
  for (const [a, b] of SPECIAL) add(offs.find((o) => o.from >= a && o.from <= b));
  const c0 = offs[0]; // pro anomálie: stejný termín z jiného letiště / jiná délka / jiná strava
  offs.filter((o) => o.from === c0.from && o !== c0).slice(0, 3).forEach(add);
  [...pickSet].slice(0, 10).forEach((o) => {
    const st = nextState[o.key];
    const age = st.f === '00000000' ? 999 : Math.round((Date.parse(today) - Date.parse(st.f.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'))) / 864e5);
    rows.push([hi, o.partner[0], o.from, o.nights || 0, o.airport || o.airportText || '', o.board || '', o.price, o.discount || 0, okeyOf(o), age, st.h.length > 1 ? st.h.map((p) => p[1]) : 0]);
  });
  // detail po zemích
  const cs = slug(m.country);
  const D = (detail[cs] ??= { h: {}, u: {} });
  D.h[m.gid] = {
    p: m.perex || '', g: (m.gallery || []).slice(0, 6),
    ...(m.lat && m.lng ? { ll: [Math.round(m.lat * 1e5) / 1e5, Math.round(m.lng * 1e5) / 1e5] } : {}),
    hu: Object.fromEntries(m.hs.map((h) => [h.partner[0], h.url || ''])),
    t: offs.slice(0, 120).map((o) => [o.partner[0], o.from, o.nights || 0, o.airport || o.airportText || '', o.board || '', o.price, okeyOf(o)]),
  };
  for (const o of offs.slice(0, 120)) D.u[okeyOf(o)] = o.url;
  for (const o of rows.filter((r) => r[0] === hi)) D.u[o[8]] ??= offs.find((x) => okeyOf(x) === o[8])?.url;
});
const next = new Date(Date.now() + 2 * 3600e3).toISOString();
await mkdir(OUT + 'web/d', { recursive: true });
await mkdir(HERE + 'state', { recursive: true });
await writeFile(OUT + 'web/main.json', JSON.stringify({ gen: now, next, h: hotelsOut, o: rows }));
for (const [cs, D] of Object.entries(detail)) await writeFile(`${OUT}web/d/${cs}.json`, JSON.stringify(D));
await writeFile(STATE, JSON.stringify(nextState));

// state/hotels.json – dlouhá historie každého hotelu po dnech: [den, nejlevnější termín, nejlevnější týden 6–8 nocí]
// Drží se natrvalo (max ~13 měsíců), je to náš datový náskok: nikdo jiný historii hotelů napříč cestovkami nemá.
{
  const HST = HERE + 'state/hotels.json';
  let hs = {}; try { hs = JSON.parse(await readFile(HST, 'utf8')); } catch {}
  const wk = (o) => o.nights >= 6 && o.nights <= 8;
  const cutoff = +new Date(Date.parse(today) - 120 * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const out = {};
  for (const [g, arr] of Object.entries(hs)) if (arr.length && arr[arr.length - 1][0] >= cutoff) out[g] = arr; // hotely, které dočasně zmizely
  for (const m of merged) {
    let arr = out[m.gid];
    if (!arr) { // první záznam: dosypat ze 14denní historie termínů, které ještě běží
      const per = new Map();
      for (const o of m.offs) for (const [d, p] of (state[o.key]?.h || [])) {
        const e = per.get(d) || [d, Infinity, Infinity];
        e[1] = Math.min(e[1], p); if (wk(o)) e[2] = Math.min(e[2], p); per.set(d, e);
      }
      arr = [...per.values()].filter((e) => e[0] !== +day).sort((a, b) => a[0] - b[0]).map((e) => [e[0], e[1], Number.isFinite(e[2]) ? e[2] : 0]);
    }
    const live = m.offs.filter((o) => o.from >= today);
    if (!live.length) { out[m.gid] = arr; continue; }
    const w = live.filter(wk);
    arr = arr.filter((e) => e[0] !== +day);
    arr.push([+day, live[0].price, w.length ? w[0].price : 0]);
    out[m.gid] = arr.slice(-400);
  }
  await writeFile(HST, JSON.stringify(out));
  console.log(`historie hotelů: ${Object.keys(out).length}`);
}
report.push(`Web: ${hotelsOut.length} hotelů, ${rows.length} termínů ve výpisu, ${Object.keys(detail).length} souborů detailu`);
await writeFile(OUT + 'offers.xml', x);
await writeFile(OUT + 'hotels.xml', y);

// ------------------------------------------------------------ letenky (Travelpayouts / Aviasales)
// Potřebuje tajný token v proměnné TP_TOKEN (GitHub → Settings → Secrets → Actions → TP_TOKEN).
// Bez tokenu se letenky přeskočí a web jede dál bez nich.
async function flights() {
  const TOKEN = process.env.TP_TOKEN, TP = cfg.travelpayouts || {};
  if (!TOKEN && !process.argv.includes('--flights-local')) return { skipped: 'chybí TP_TOKEN' };
  const ORIGINS = TP.origins || ['PRG', 'VIE', 'KTW', 'BUD', 'BTS', 'BRQ', 'OSR'];
  const getJ = async (url, headers = {}) => {
    for (let a = 1; a <= 3; a++) {
      try { const r = await fetch(url, { headers }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
      catch (e) { if (a === 3) throw e; await sleep(2000 * a); }
    }
  };
  let cities, countries;
  if (process.argv.includes('--flights-local')) {
    cities = JSON.parse(await readFile(HERE + 'raw/tp/cities.json', 'utf8'));
    countries = JSON.parse(await readFile(HERE + 'raw/tp/countries.json', 'utf8'));
  } else {
    cities = await getJ('https://api.travelpayouts.com/data/cs/cities.json');
    countries = await getJ('https://api.travelpayouts.com/data/cs/countries.json');
  }
  const CITY = Object.fromEntries(cities.map((c) => [c.code, c]));
  const DN = new Intl.DisplayNames(['cs'], { type: 'region' });
  const CTRY = new Proxy({}, { get: (_, code) => { try { return code ? DN.of(String(code)) : ''; } catch { return ''; } } });
  const CS = { WAW: 'Varšava', MIL: 'Milán', VCE: 'Benátky', ROM: 'Řím', LON: 'Londýn', PAR: 'Paříž', BCN: 'Barcelona', MAD: 'Madrid', LIS: 'Lisabon', ATH: 'Atény', IST: 'Istanbul', BER: 'Berlín', MUC: 'Mnichov', VIE: 'Vídeň', PRG: 'Praha', BRU: 'Brusel', AMS: 'Amsterdam', CPH: 'Kodaň', STO: 'Stockholm', OSL: 'Oslo', HEL: 'Helsinky', REK: 'Reykjavík', DUB: 'Dublin', EDI: 'Edinburgh', NAP: 'Neapol', FLR: 'Florencie', PMO: 'Palermo', CTA: 'Catania', BRI: 'Bari', NCE: 'Nice', MRS: 'Marseille', LYS: 'Lyon', GVA: 'Ženeva', ZRH: 'Curych', MLA: 'Malta', LCA: 'Larnaka', PFO: 'Paphos', TLV: 'Tel Aviv', CAI: 'Káhira', HRG: 'Hurghada', SSH: 'Šarm aš-Šajch', RAK: 'Marrákeš', AGA: 'Agadir', TFS: 'Tenerife', LPA: 'Gran Canaria', ACE: 'Lanzarote', FUE: 'Fuerteventura', PMI: 'Mallorca', IBZ: 'Ibiza', AGP: 'Málaga', ALC: 'Alicante', VLC: 'Valencie', SVQ: 'Sevilla', OPO: 'Porto', FAO: 'Faro', FNC: 'Madeira', DXB: 'Dubaj', AUH: 'Abú Dhabí', DOH: 'Dauhá', MCT: 'Maskat', BKK: 'Bangkok', HKT: 'Phuket', DPS: 'Bali', SIN: 'Singapur', HKG: 'Hongkong', TYO: 'Tokio', SEL: 'Soul', PEK: 'Peking', SHA: 'Šanghaj', KUL: 'Kuala Lumpur', MLE: 'Maledivy', CMB: 'Kolombo', DEL: 'Dillí', NYC: 'New York', LAX: 'Los Angeles', MIA: 'Miami', SFO: 'San Francisco', CHI: 'Chicago', YTO: 'Toronto', YMQ: 'Montreal', CUN: 'Cancún', HAV: 'Havana', PUJ: 'Punta Cana', SDQ: 'Santo Domingo', ZNZ: 'Zanzibar', SEZ: 'Seychely', MRU: 'Mauricius', CPT: 'Kapské Město', NBO: 'Nairobi', SID: 'Kapverdy', TIA: 'Tirana', SPU: 'Split', DBV: 'Dubrovník', ZAG: 'Záhřeb', BEG: 'Bělehrad', SOF: 'Sofie', VAR: 'Varna', BOJ: 'Burgas', OTP: 'Bukurešť', RHO: 'Rhodos', HER: 'Kréta', CFU: 'Korfu', KGS: 'Kos', ZTH: 'Zakynthos', JMK: 'Mykonos', JTR: 'Santorini', SKG: 'Soluň', AYT: 'Antalya', DLM: 'Dalaman', BJV: 'Bodrum', TBS: 'Tbilisi', EVN: 'Jerevan', BUD: 'Budapešť', KRK: 'Krakov', KTW: 'Katovice', BTS: 'Bratislava', RIX: 'Riga', TLL: 'Tallinn', VNO: 'Vilnius', SJJ: 'Sarajevo', TGD: 'Podgorica', OHD: 'Ochrid', MAN: 'Manchester', LIV: 'Liverpool', BUE: 'Buenos Aires', RIO: 'Rio de Janeiro', SAO: 'São Paulo', LIM: 'Lima', BOG: 'Bogotá', SYD: 'Sydney', MEL: 'Melbourne', AKL: 'Auckland', MNL: 'Manila', SGN: 'Ho Či Minovo Město', HAN: 'Hanoj', REP: 'Siem Reap', KTM: 'Káthmándú', TFN: 'Tenerife', KEF: 'Reykjavík', RVN: 'Rovaniemi' };
  const rows = [], log = [];
  // Kiwi.com (česky, Kč, 3 % provize): partnerský odkaz si necháme vyrobit přes API, ať máme správné parametry programu
  let KIWI = null;
  if (TOKEN && TP.kiwi !== false) {
    for (let a = 1; a <= 8 && !KIWI; a++) try {
      if (a > 1) await sleep(4000);
      const r = await fetch('https://api.travelpayouts.com/links/v1/create', { method: 'POST', headers: { 'X-Access-Token': TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ trs: +TP.trs, marker: +TP.marker, shorten: false, links: [{ url: 'https://www.kiwi.com/deep?from=PRG&to=BKK&lang=cz&currency=CZK' }] }) });
      const j = await r.json(); const pu = j?.result?.links?.[0]?.partner_url || '';
      if (/^https:\/\/tp\.media\/r\?/.test(pu)) { const u = new URL(pu); u.searchParams.delete('u'); KIWI = u.toString() + '&u='; log.push('kiwi odkazy: ' + KIWI); }
      else if (pu) { log.push('kiwi odkazy: neznámý tvar ' + pu + ' – zůstává Aviasales'); break; }
      else if (a === 8) log.push('kiwi odkazy: nepodařilo se (' + JSON.stringify(j).slice(0, 200) + ') – zůstává Aviasales');
    } catch (e) { log.push('kiwi odkazy: CHYBA ' + e.message + ' – zůstává Aviasales'); }
  }
  const RUNS = ORIGINS.map((o) => [o, 0]).concat((TP.business || ['PRG', 'VIE', 'BUD']).map((o) => [o, 1]));
  for (const [o, cls] of RUNS) {
    let data = [];
    try {
      if (process.argv.includes('--flights-local')) data = JSON.parse(await readFile(`${HERE}raw/tp/latest-${o}${cls ? '-b' : ''}.json`, 'utf8')).data || [];
      else {
        const u = `https://api.travelpayouts.com/aviasales/v3/get_latest_prices?origin=${o}&currency=czk&period_type=year&one_way=false&limit=1000&page=1&sorting=price&show_to_affiliates=true&trip_class=${cls}`;
        const j = await getJ(u, { 'X-Access-Token': TOKEN });
        data = j.data || [];
        await mkdir(HERE + 'raw/tp', { recursive: true });
        await writeFile(`${HERE}raw/tp/latest-${o}${cls ? '-b' : ''}.json`, JSON.stringify(j));
        if (!cls && j.data && j.data[0]) log.push('pole: ' + Object.keys(j.data[0]).join(','));
      }
    } catch (e) { log.push(`letenky ${o}: CHYBA ${e.message}`); continue; }
    // obvyklá cena trasy = medián všech nalezených cen na dané trase
    const byDest = {};
    for (const f of data) {
      if (!f.destination || !f.value || !f.depart_date || !f.return_date) continue;
      if (f.depart_date < today) continue;
      (byDest[f.destination] ??= []).push(f);
    }
    for (const [dst, arr] of Object.entries(byDest)) {
      arr.sort((a, b) => a.value - b.value);
      const prices = arr.map((f) => f.value), mid = prices[Math.floor(prices.length / 2)];
      const c = CITY[dst] || CITY[(arr[0].destination_airport || '')] || {};
      if (['RU', 'BY'].includes(c.country_code)) continue; // sankce, nedává smysl nabízet
      const city = CS[dst] || (c.name_translations && (c.name_translations.cs || c.name_translations.en)) || c.name || dst;
      // nejlevnější termín + pár dalších levných v jiných měsících
      const seenM = new Set();
      for (const f of arr) {
        const m = f.depart_date.slice(0, 7);
        if (seenM.has(m)) continue; seenM.add(m);
        const dd = (s) => s.slice(8, 10) + s.slice(5, 7);
        const search = `https://www.aviasales.com/search/${o}${dd(f.depart_date)}${dst}${dd(f.return_date)}${cls ? 'c' : ''}1?currency=czk&locale=cs`;
        const dk = (x) => x.slice(8, 10) + '-' + x.slice(5, 7) + '-' + x.slice(0, 4);
        const kiwi = `https://www.kiwi.com/deep?from=${o}&to=${dst}&departure=${dk(f.depart_date)}&return=${dk(f.return_date)}&lang=cz&currency=CZK&adults=1&bags=1&stopNumber=1~true${cls ? '&cabinClass=BUSINESS-false' : ''}`;
        const link = KIWI ? KIWI + encodeURIComponent(kiwi) : `https://tp.media/r?marker=${TP.marker}&trs=${TP.trs}&p=4114&campaign_id=100&u=${encodeURIComponent(search)}`;
        rows.push([o, dst, city, CTRY[c.country_code] || c.country_code || '', f.depart_date.slice(0, 10), f.return_date.slice(0, 10), Math.round(f.value), Math.round(mid), f.number_of_changes ?? null, link, c.coordinates ? [c.coordinates.lat, c.coordinates.lon] : null, f.distance || null, f.airline || '', cls]);
        if (seenM.size >= ((f.distance || 0) > 3000 ? 6 : 3)) break;
      }
    }
    log.push(`letenky ${o}${cls ? ' business' : ''}: ${data.length} cen, ${Object.keys(byDest).length} destinací`);
  }
  await mkdir(OUT + 'web', { recursive: true });
  await writeFile(OUT + 'web/flights.json', JSON.stringify({ gen: now, f: rows }));
  return { rows: rows.length, log };
}
const FL = await flights().catch((e) => ({ error: e.message }));
report.push('', 'Letenky: ' + JSON.stringify(FL.rows !== undefined ? { rows: FL.rows } : FL), ...(FL.log || []));

const per = (p) => allLive.filter((o) => o.partner === p).length;
const countries = {}; for (const m of merged) countries[m.country] = (countries[m.country] || 0) + 1;
report.push('',
  `CELKEM hotely ${merged.length} (${ORDER.map((p) => `${p} ${live.filter((h) => h.partner === p).length}`).join(', ')}; spárováno ${matches}, u víc cestovek ${merged.filter((m) => m.hs.length > 1).length})`,
  `Budoucí termíny ${allLive.length} (Dovolená ${per('dovolena')}, Invia ${per('invia')})`,
  'Země: ' + Object.entries(countries).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
for (const [k, s] of Object.entries(unknown)) if (s.size) report.push(`Nenamapované (${k}): ${[...s].join(', ')}`);
await writeFile(OUT + 'report.txt', report.join('\n') + '\n');
console.log(report.slice(-6).join('\n'));
// ladění: node convert.mjs --local --pairs  (vypíše spárované hotely Invia <=> Dovolená)
if (process.argv.includes('--pairs')) for (const [a, b] of groupOf) if (a !== b) console.log(hotels.get(a).name, ' <=> ', hotels.get(b).name);
