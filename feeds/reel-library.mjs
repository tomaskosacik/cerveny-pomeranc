// Knihovna stálého obsahu pro reels Červeného pomeranče.
// Točí se po dnech (každý formát má jinou délku seznamu, takže se kombinace neopakují).
// Přidávej klidně další položky na konec seznamu – generátor je začne brát sám.

// Pravda, nebo mýtus?  v: true = pravda, false = mýtus; c = země pro fotku na pozadí (nepovinné)
export const MYTHS = [
  { s: 'Last minute je vždycky levnější.', v: false, e: 'V hlavní sezóně a o prázdninách zájezdy na poslední chvíli často spíš podraží.' },
  { s: 'V Egyptě se dá koupat i v lednu.', v: true, c: 'Egypt', e: 'Rudé moře má v zimě kolem 22 °C. Přes den bývá ve slunci příjemně.' },
  { s: 'Na Kanárech je v zimě kolem 30 stupňů.', v: false, c: 'Kanárské ostrovy', e: 'Přes den spíš 20–22 °C. Věčné jaro, ne tropy.' },
  { s: 'Do Egypta potřebuješ vízum.', v: true, c: 'Egypt', e: 'Většinou ano, kupuje se po příletu. Výjimkou je jen pobyt na Sinaji.' },
  { s: 'Dubaj je v létě ideální na pláž.', v: false, c: 'Spojené arabské emiráty', e: 'V červenci a srpnu bývá přes 40 °C. Nejlepší je od listopadu do března.' },
  { s: 'Krém s SPF 50 tě chrání celý den.', v: false, e: 'Po koupání a zhruba každé dvě hodiny je potřeba ho nanést znovu.' },
  { s: 'Hvězdičky hotelů jsou všude na světě stejné.', v: false, e: 'Každá země je uděluje po svém. Turecké a řecké 5★ jsou dva různé světy.' },
  { s: 'Na Phuketu je v lednu období dešťů.', v: false, c: 'Thajsko', e: 'Leden patří na Phuketu k nejsušším měsícům. Prší tam hlavně v létě a na podzim.' },
  { s: 'Kapverdy leží v Karibiku.', v: false, c: 'Kapverdské ostrovy', e: 'Jsou v Atlantiku u západního pobřeží Afriky. Let trvá zhruba 6,5 hodiny.' },
  { s: 'Kanárské ostrovy patří Portugalsku.', v: false, c: 'Kanárské ostrovy', e: 'Patří Španělsku. Portugalská je Madeira.' },
  { s: 'Dubaj je hlavní město Emirátů.', v: false, c: 'Spojené arabské emiráty', e: 'Hlavní město je Abú Dhabí. Dubaj je jen největší a nejznámější.' },
  { s: 'V zimě je v Turecku o dvě hodiny víc než u nás.', v: true, c: 'Turecko', e: 'Turecko nemění čas. V zimě je to +2 hodiny, v létě +1.' },
  { s: 'Zanzibar patří k Tanzanii.', v: true, c: 'Zanzibar', e: 'Je to poloautonomní souostroví Tanzanie v Indickém oceánu.' },
  { s: 'Bali je samostatný stát.', v: false, e: 'Bali je jeden z ostrovů Indonésie.' },
  { s: 'Na Krétě je v říjnu ještě teplé moře.', v: true, c: 'Řecko', e: 'Moře mívá v říjnu kolem 23 °C. Pro mnohé nejlepší měsíc na Krétu.' },
  { s: 'V Řecku se v dubnu pohodlně vykoupeš.', v: false, c: 'Řecko', e: 'Moře mívá v dubnu kolem 17 °C. Na sluníčko super, na plavání pro otužilce.' },
  { s: 'Pas musí platit ještě půl roku po návratu.', v: true, e: 'Pro řadu zemí ano – například Egypt, Thajsko nebo Emiráty. Zkontroluj ho před nákupem.' },
  { s: 'Žraloci v Rudém moři útočí běžně.', v: false, c: 'Egypt', e: 'Útoky jsou velmi vzácné. Daleko větší riziko je spálení nebo ježek pod nohou.' },
  { s: 'V letadle ti otékají nohy.', v: true, e: 'Dlouhé sezení to dělá. Pomáhá projít se uličkou a pít vodu.' },
  { s: 'Maledivy jsou jen pro boháče.', v: false, c: 'Maledivy', e: 'Na místních ostrovech jsou i levnější penziony. Resorty nad vodou jsou ale opravdu drahé.' },
  { s: 'Do Thajska se letí kolem 11 hodin.', v: true, c: 'Thajsko', e: 'Přímý let z Prahy trvá zhruba 11 hodin, s přestupem víc.' },
  { s: 'Madeira patří Španělsku.', v: false, e: 'Madeira je portugalská. Španělské jsou Kanáry.' },
  { s: 'V Egyptě je stejný čas jako u nás.', v: false, c: 'Egypt', e: 'Je tam o hodinu víc. V zimě i v létě.' },
  { s: 'Do Dominikány se letí přes 10 hodin.', v: true, c: 'Dominikánská republika', e: 'Přímý let trvá zhruba 10–11 hodin. Zato tam čeká Karibik.' },
  { s: 'Kypr patří do Evropské unie.', v: true, c: 'Kypr', e: 'Ano, od roku 2004. Platí se tam eurem.' },
  { s: 'Na Kypru se jezdí vpravo.', v: false, c: 'Kypr', e: 'Jezdí se vlevo, jako ve Velké Británii. Pozor při půjčení auta.' },
  { s: 'V Tunisku se natáčely Hvězdné války.', v: true, c: 'Tunisko', e: 'Planeta Tatooine se točila v tuniské poušti. Kulisy tam stojí dodnes.' },
  { s: 'Hurghada a Šarm aš-Šajch jsou na stejném břehu.', v: false, c: 'Egypt', e: 'Hurghada je na africké pevnině, Šarm na Sinajském poloostrově. Dělí je moře.' },
];

// Hádej zemi podle 3 nápověd.  c = název země tak, jak je v datech (pro fotku a cenu)
export const HINTS = [
  { c: 'Egypt', h: ['Platí se tu librou.', 'Moře tu má i v lednu kolem 22 °C.', 'Pyramidy.'] },
  { c: 'Turecko', h: ['Snídaně tu zabere celý stůl.', 'Jedno z jeho měst leží na dvou kontinentech.', 'Antalya a Alanya.'] },
  { c: 'Řecko', h: ['„Nai“ tu znamená ano.', 'Má tisíce ostrovů a ostrůvků.', 'Akropolis.'] },
  { c: 'Kanárské ostrovy', h: ['Je tu nejvyšší hora Španělska.', 'Jaro tu je skoro celý rok.', 'Tenerife a Gran Canaria.'] },
  { c: 'Thajsko', h: ['Říká se mu země úsměvů.', 'Hlavní město má nejdelší oficiální název na světě.', 'Phuket a tuk-tuky.'] },
  { c: 'Spojené arabské emiráty', h: ['Policie tu jezdí i ve sportovních autech.', 'Stojí tu nejvyšší budova světa.', 'Dubaj.'] },
  { c: 'Kypr', h: ['Jezdí se tu vlevo.', 'Podle legendy se tu z moře zrodila Afrodita.', 'Pafos a Larnaka.'] },
  { c: 'Tunisko', h: ['Natáčely se tu Hvězdné války.', 'Začíná tu Sahara.', 'Hammamet a Monastir.'] },
  { c: 'Maledivy', h: ['Je to nejníže položená země světa.', 'Tvoří ji přes tisíc ostrovů.', 'Vily nad vodou.'] },
  { c: 'Mexiko', h: ['Stojí tu mayské pyramidy.', 'Odsud pochází čokoláda i tacos.', 'Cancún.'] },
  { c: 'Dominikánská republika', h: ['Dělí se o ostrov s Haiti.', 'Tančí se tu merengue.', 'Punta Cana.'] },
  { c: 'Kuba', h: ['Po ulicích jezdí auta z 50. let.', 'Proslavily ji doutníky a rum.', 'Havana.'] },
  { c: 'Kapverdské ostrovy', h: ['Leží v Atlantiku u Afriky.', 'Mluví se tu portugalsky.', 'Sal a Boa Vista.'] },
  { c: 'Zanzibar', h: ['Říká se mu ostrov koření.', 'Narodil se tu Freddie Mercury.', 'Patří k Tanzanii.'] },
  { c: 'Omán', h: ['Je to sultanát.', 'Odedávna je známý kadidlem.', 'Maskat.'] },
  { c: 'Srí Lanka', h: ['Má tvar slzy.', 'Dřív se jmenovala Cejlon.', 'Čaj a sloni.'] },
  { c: 'Mauricius', h: ['Žil tu pták dronte, který vyhynul.', 'Leží v Indickém oceánu východně od Madagaskaru.', 'Port Louis.'] },
  { c: 'Bulharsko', h: ['Kývnutí hlavou tu znamená ne.', 'Platí se tu eurem teprve chvíli.', 'Slunečné pobřeží.'] },
  { c: 'Itálie', h: ['Espresso se tu pije ve stoje u baru.', 'Na mapě má tvar boty.', 'Řím a pizza.'] },
  { c: 'Španělsko', h: ['Večeří se tu klidně ve 22 hodin.', 'Paella.', 'Barcelona a Mallorca.'] },
  { c: 'Portugalsko', h: ['Vymysleli tu dortíky pastel de nata.', 'Zpívá se tu smutné fado.', 'Algarve a Lisabon.'] },
  { c: 'Seychely', h: ['Žijí tu obří želvy.', 'Roste tu největší semeno na světě.', 'Mahé a Praslin.'] },
];

// Formáty, které se v knihovně točí – pro stránku s přehledem a pro popisky.
export const FORMATS = {
  'note-tip': { name: 'Poznámka – tip', why: 'Lidi si ji ukládají a sdílejí. Buduje sledující.' },
  'note-data': { name: 'Poznámka s cenami', why: 'Konkrétní ceny dneška. Vede na web.' },
  guess: { name: 'Hádej cenu', why: 'Lidi tipují do komentářů, cena až na konci = dokoukají video.' },
  where: { name: 'Kde to je?', why: 'Kvíz A/B/C. Komentáře a dokoukání.' },
  myth: { name: 'Pravda, nebo mýtus?', why: 'Rychlá hra, lidi se hádají v komentářích.' },
  ab: { name: 'A, nebo B?', why: 'Dva hotely za stejné peníze. Komentáře A/B.' },
  budget: { name: 'Kam za X Kč', why: 'Pět tipů pod rozpočet. Ukládá se, vede na web.' },
  theme: { name: 'Výběr dne', why: 'Odlet do týdne, 5★ levně, nejlépe hodnocené. Vede na web.' },
  hints: { name: 'Hádej zemi', why: 'Tři nápovědy, odhalení s cenou. Komentáře.' },
  drop: { name: 'Zlevnilo', why: 'Konkrétní pokles ceny. Bral bys? ANO/NE.' },
  deal: { name: 'Poklad dne', why: 'Nejlepší poměr cena/výkon. Bral bys? ANO/NE.' },
  moreless: { name: 'Víc, nebo míň?', why: 'Hra s dvěma cenami. Komentáře VÍC/MÍŇ.' },
};
