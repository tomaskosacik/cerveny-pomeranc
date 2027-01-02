// Přesměrování na hlavní doménu lovecdovolenych.cz (301, se zachovanou cestou).
// Stará doména cervenypomeranc.cz a www varianty → https://lovecdovolenych.cz.
// API a service worker necháváme běžet i na staré doméně (push odběry, ikony na ploše).
const MAIN = 'lovecdovolenych.cz';
const KEEP = /^\/(api\/|sw\.js$|manifest\.webmanifest$)/;

export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  const host = url.hostname;
  if (host !== MAIN && (host === 'www.' + MAIN || /(^|\.)cervenypomeranc\.cz$/.test(host)) && !KEEP.test(url.pathname)) {
    return Response.redirect(`https://${MAIN}${url.pathname}${url.search}`, 301);
  }
  return ctx.next();
}
