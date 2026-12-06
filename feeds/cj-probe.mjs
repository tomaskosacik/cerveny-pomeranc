// Jednorázová sonda CJ Product API: vypíše schéma a ukázku produktů (bez tokenu v logu).
const T = process.env.CJ_TOKEN, CID = '7825564';
if (!T) { console.log('CJ_TOKEN chybí'); process.exit(1); }
const q = async (query) => {
  const r = await fetch('https://ads.api.cj.com/query', { method: 'POST', headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  const t = await r.text(); console.log('HTTP', r.status); return t;
};
const typeQ = (n) => `{ __type(name:"${n}") { name kind fields { name args { name type { name kind ofType { name } } } type { name kind ofType { name kind } } } possibleTypes { name } } }`;
console.log((await q(`{ __schema { queryType { fields { name args { name type { name kind ofType { name kind } } } } } } }`)).slice(0, 6000));
for (const n of ['Product', 'ProductsResult', 'Products']) console.log(n, (await q(typeQ(n))).slice(0, 5000));
console.log((await q(`{ products(companyId:"${CID}", partnerStatus: JOINED, limit: 5) { totalCount count resultList { advertiserId advertiserName id title price { amount currency } link } } }`)).slice(0, 4000));
