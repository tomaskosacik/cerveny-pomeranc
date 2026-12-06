const T = process.env.CJ_TOKEN;
const post = async (url, query) => { const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) }); return `HTTP ${r.status} ${await r.text()}`; };
const ADS = 'https://ads.api.cj.com/query';
console.log('PROPS', (await post('https://accounts.api.cj.com/graphql', `{ promotionalProperties(publisherId: "8131442") { totalCount resultList { id name status } } }`)).slice(0, 1500));
console.log('TE', (await post(ADS, `{ __type(name:"TravelExperience") { fields { name type { name kind ofType { name kind } } } } }`)).slice(0, 5000));
const adv = {};
let off = 0;
while (off < 10000) {
  const t = await post(ADS, `{ products(companyId:"8131442", partnerStatus: JOINED, limit: 1000, offset: ${off}) { count resultList { advertiserName id title } } }`);
  const j = JSON.parse(t.slice(t.indexOf(' ', 5) + 1)); const L = j.data?.products?.resultList || [];
  for (const p of L) { const a = adv[p.advertiserName] ??= { n: 0, ids: new Set() }; a.n++; a.ids.add(p.id); }
  if (L.length < 1000) break; off += 1000;
}
for (const [k, v] of Object.entries(adv)) console.log('ADV', k, v.n, 'unikátních id', v.ids.size);
