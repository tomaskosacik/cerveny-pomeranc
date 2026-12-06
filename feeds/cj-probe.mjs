import { fetchCJ } from './cj.mjs';
const all = await fetchCJ(process.env.CJ_TOKEN);
// ukázka pro lokální test: každý 15. produkt
for (const p of all.filter((_, i) => i % 15 === 0)) console.log('P\t' + JSON.stringify(p));
