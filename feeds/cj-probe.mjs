// Sonda CJ API (bez tokenu v logu).
const T = process.env.CJ_TOKEN;
const post = async (url, query) => {
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  const t = await r.text(); return `HTTP ${r.status} ${t}`;
};
const ADS = 'https://ads.api.cj.com/query';
console.log('TYPES', (await post(ADS, `{ __type(name:"Product") { possibleTypes { name } } }`)).slice(0, 2000));
for (const cid of ['8131442', '7825564']) {
  console.log('PROPS', cid, (await post('https://accounts.api.cj.com/graphql', `{ promotionalProperties(requestorId: "${cid}") { totalCount resultList { id name status } } }`)).slice(0, 1500));
  console.log('PROD', cid, (await post(ADS, `{ products(companyId:"${cid}", partnerStatus: JOINED, limit: 3) { totalCount count resultList { __typename advertiserId advertiserName id title description price { amount currency } link imageLink customLabel0 customLabel1 customLabel2 customLabel3 customLabel4 brand serviceableAreas } } }`)).slice(0, 4000));
}
