// CJ Affiliate (Fischer, Exim Tours, TUI, Čedok): stažení zájezdů přes Product API (GraphQL).
// Token je v GitHub secret CJ_TOKEN. CID = naše firma v CJ, PID = web cervenypomeranc.cz (pro affiliate odkazy).
export const CJ_CID = '8131442', CJ_PID = '101932332';
export const CJ_PARTNER = { '5905992': 'fischer', '5906045': 'exim', '6785595': 'tui', '6179554': 'cedok' };
const FIELDS = `advertiserId advertiserName id title description imageLink additionalImageLink link price { amount currency }
  starRating destinationName locationName destinationCountry destinationLatitude destinationLongitude originCity duration
  diningOptions roomType travelStartDate travelEndDate travelType brand linkCode(pid: "${CJ_PID}") { clickUrl }`;

export async function fetchCJ(token, log = console.log) {
  const all = [];
  for (let offset = 0, guard = 0; guard < 60; guard++) {
    const query = `{ products(companyId: "${CJ_CID}", partnerStatus: JOINED, limit: 1000, offset: ${offset}) { count totalCount resultList { ... on TravelExperience { ${FIELDS} } } } }`;
    let j;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await fetch('https://ads.api.cj.com/query', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
        j = await r.json();
        if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 300));
        break;
      } catch (e) { log(`✗ cj offset ${offset} pokus ${attempt}: ${e.message}`); if (attempt === 3) throw e; await new Promise((s) => setTimeout(s, 4000 * attempt)); }
    }
    const L = j.data.products.resultList || [];
    all.push(...L.filter((p) => p && p.id));
    if (L.length < 1000) break;
    offset += 1000;
  }
  log(`✓ cj ${all.length} produktů`);
  return all;
}
