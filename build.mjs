// Builds the whole site into dist/. No dependencies: run `node build.mjs`.
import fs from 'node:fs';
import path from 'node:path';
import { limitOf } from './lib/pricing.mjs';

const read = f => JSON.parse(fs.readFileSync(`data/${f}.json`));
const products = read('products'), producers = read('producers'), articles = read('articles'), pages = read('pages');
const SITE = 'https://thewinehustle.com';
// Optional: set CONTACT_EMAIL in Netlify to show another address on the contact page than the one in data/pages.json.
const CONTACT = process.env.CONTACT_EMAIL || '';
const KINDS = { red: 'Red', white: 'White', rose: 'Rosé', sparkling: 'Sparkling', sweet: 'Sweet, dry & fortified', oil: 'Olive oil' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const euro = c => '€' + (c / 100).toFixed(2);
const has = f => Boolean(f) && fs.existsSync(`static/img/${f}`);
const by = Object.fromEntries(producers.map(p => [p.handle, p]));
const winesOf = h => products.filter(p => p.producer === h);
const canBuy = p => p.options.some(o => limitOf(o) > 0);
const priced = p => p.options[0].price > 0;
const soldOut = p => p.options.every(o => o.stock === 0);
// Leave out photos that are not in static/img yet.
const body = h => h.replace(/<p><img src="\/img\/([^"]+)"[^>]*><\/p>/g, (m, f) => has(f) ? m : '');

const GLASS = {
  red: ['#2b1016', '#5a1a26', '#6e1f2a'], white: ['#c9b45c', '#e7d88f', '#5b7f63'], rose: ['#d9775f', '#f0a58c', '#b5493a'],
  sparkling: ['#24402f', '#3d6349', '#c9a24a'], sweet: ['#7a3a12', '#b8641f', '#3b5f8a'], oil: ['#4f5a1f', '#7c8a35', '#c4714f'],
  none: ['#1f3329', '#38574a', '#3b5f8a'],
};
let n = 0;
function bottle(kind, label = '') {
  const [dark, light, cap] = GLASS[kind] || GLASS.none, id = `b${++n}`, wide = kind === 'sparkling';
  const words = label.split(' ').filter(w => !/^(Bodegas?|de|del)$/.test(w)).slice(0, 2);
  const shape = wide
    ? 'M41 26h18v38c0 26 20 34 20 66v124c0 5-4 8-9 8H30c-5 0-9-3-9-8V130c0-32 20-40 20-66z'
    : 'M42 26h16v54c0 16 16 20 16 40v134c0 5-3 8-8 8H34c-5 0-8-3-8-8V120c0-20 16-24 16-40z';
  const x = wide ? 21 : 26, w = wide ? 58 : 48;
  return `<svg class="drawn" viewBox="0 0 100 270" aria-hidden="true"><defs><linearGradient id="${id}"><stop stop-color="${light}"/><stop offset=".45" stop-color="${dark}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
<path d="${shape}" fill="url(#${id})"/><rect x="40" y="8" width="20" height="${wide ? 62 : 46}" rx="3" fill="${cap}"/>
<rect x="${x}" y="150" width="${w}" height="72" fill="#f4f1ec"/><rect x="${x}" y="212" width="${w}" height="4" fill="${cap}"/>
${words.map((t, i) => `<text x="50" y="${words.length > 1 ? 178 + i * 14 : 186}" text-anchor="middle" font-family="Barlow Condensed" font-weight="600" font-size="${t.length > 8 ? 10.5 : 13}" fill="#1a1a1a">${esc(t.toUpperCase())}</text>`).join('')}
<path d="M34 118v134" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/></svg>`;
}
const shot = (p, eager) => has(p.image)
  ? `<img src="/img/${p.image}" alt="${esc(`${p.name}, ${by[p.producer].name}`)}"${eager ? '' : ' loading="lazy"'}>` : bottle(p.kind, by[p.producer].name);

const stepper = p => `<span class="step" data-step="${p.options[0].id}"><button type="button" data-less aria-label="One less ${esc(p.name)}" hidden>−</button><output hidden></output><button type="button" data-more aria-label="Add ${esc(p.name)} to your order">Add</button></span>`;
const card = p => {
  const o = p.options[0], buy = canBuy(p), soon = !priced(p) && !soldOut(p), maker = by[p.producer].name;
  const search = `${p.name} ${maker} ${p.region} ${p.facts.map(f => f[1]).join(' ')}`;
  const action = !priced(p) ? `<span class="out">${soon ? 'Coming soon' : 'Sold out'}</span>`
    : `<span class="out" data-gone${buy ? ' hidden' : ''}>Sold out</span><span data-sale${buy ? '' : ' hidden'}>${p.options.length > 1 ? `<a class="btn small" href="/products/${p.handle}/">Choose</a>` : stepper(p)}</span>`;
  return `<li class="card"${ids(p)} data-kind="${p.kind || ''}" data-region="${esc(p.region)}" data-price="${o.price}" data-in="${buy ? 1 : 0}" data-text="${esc(search)}">
<a class="shot k-${p.kind || 'none'}" href="/products/${p.handle}/" tabindex="-1" aria-hidden="true">${shot(p)}</a>
<h3><a href="/products/${p.handle}/">${esc(p.name)}</a></h3><p class="by">${esc(maker)}${p.region ? `<br>${esc(p.region)}` : ''}</p>
<div class="buy"><span class="price">${priced(p) ? (p.options.length > 1 ? 'From ' : '') + euro(o.price) : soon ? 'Price soon' : ''}</span>${action}</div></li>`;
};

// app.js shows data-sale or data-gone inside each data-ids, following the shared stock.
const ids = p => priced(p) ? ` data-ids="${p.options.map(o => o.id).join(' ')}"` : '';

// Announcement bar: the list is repeated so the strip can loop without a gap; only the first copy is read aloud.
const NEWS = [
  ['Tuesday and Saturday', 'We pack every order by hand and ship twice a week with PostNL.'],
  ['€4.95, or free from €75', 'One flat rate anywhere in the Netherlands.'],
  ['30 days on faulty bottles', 'Corked or oxidised? We replace it or refund it.'],
];
const newsList = hidden => `<ul${hidden ? ' aria-hidden="true"' : ''}>${NEWS.map(([title, line]) => `<li><b>${esc(title)}</b> ${esc(line)}</li>`).join('')}</ul>`;
const NEWS_BAR = `<div class="bar" role="region" aria-label="Announcements"><div class="belt">${[0, 1, 2, 3, 4, 5].map(newsList).join('')}</div></div>`;
// A bottle that fills up as the order gets closer to free delivery. app.js sets --left from 1 (empty) to 0 (full).
const OUTLINE = 'M27 8H43V52C43 72 61 74 61 98V186Q61 194 53 194H17Q9 194 9 186V98C9 74 27 72 27 52Z';
const GAUGE = `<svg class="gauge" viewBox="6 0 76 197" aria-hidden="true"><defs><clipPath id="glass"><path d="${OUTLINE}"/></clipPath></defs>
<path d="${OUTLINE}" fill="#dfe9e4"/><g clip-path="url(#glass)"><g class="wine"><path class="wave" d="M-60 46q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0V400H-60Z"/></g></g>
<path d="M17 104V178" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-linecap="round" fill="none"/><path d="${OUTLINE}" class="line"/>
<g class="done"><path d="M29 1H41V13H29Z" fill="#c08a4f" class="line"/><path d="M9 118H61V160H9Z" fill="#f4f1ec" class="line"/><text x="35" y="146">TWH</text></g>
<g class="goal"><path d="M46 46H55" class="line"/><text x="69" y="51">€75</text></g></svg>`;
// The order itself: in the side panel on every page, and on /cart/, where Stripe sends people back to.
const ORDER = `<div id="empty" hidden><p>No bottles yet.</p><a class="btn" href="/collections/">See the wines</a></div>
<div class="cart" id="cart" hidden><ul id="lines"></ul><form id="pay">${GAUGE}<div class="beside"><dl id="sums"></dl><p id="nudge" role="status"></p>
<label class="check"><input type="checkbox" id="adult" required> I am 18 or older</label><label class="check"><input type="checkbox" id="terms" required> <span>I agree to the <a href="/policies/terms-of-service/">terms</a></span></label>
</div><button class="btn">Order and pay</button><p id="problem" role="alert"></p><p class="hint">You fill in your address and pay on Stripe's secure page. We only deliver in the Netherlands, to someone aged 18 or older. The courier checks ID.</p></form></div>`;
const DRAWER = `<dialog id="drawer" aria-labelledby="drawer-title"><div class="panel"><div class="top"><h2 id="drawer-title">Your order</h2><button class="close" type="button" aria-label="Close your order" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>${ORDER}</div></dialog>`;
const NAV = [['/collections/', 'Wines'], ['/producers/', 'Wineries'], ['/pages/about-us/', 'Our story'], ['/blogs/noticias/', 'Blog'], ['/pages/contact/', 'Contact']];
const LOGO = 'logo-twh-web.webp';
const written = [];
// The sommelier: a button on every page. The questions are in src/sommelier.js and what it knows about each wine in data/sommelier.json.
const SOMMELIER = `<button class="ask" type="button" aria-expanded="false" aria-controls="sommelier">${has(LOGO) ? `<img src="/img/${LOGO}" alt="" width="44" height="44">` : ''}<span><i>Virtual </i>sommelier</span></button>
<dialog id="sommelier" aria-labelledby="som-title"><div class="top"><h2 id="som-title">Virtual sommelier</h2><button class="close" type="button" aria-label="Close the sommelier"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><div class="talk"></div></dialog>`;

function page(url, { title, description, main, data, image, index = true, cls = '', script }) {
  const full = url === '/' ? 'The Wine Hustle | Spanish wine, direct from the wineries' : `${title} | The Wine Hustle`;
  const short = description.length > 158 ? description.slice(0, 155).replace(/\s+\S*$/, '') + '…' : description;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title><meta name="description" content="${esc(short)}">
${index ? `<link rel="canonical" href="${SITE}${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(short)}"><meta property="og:type" content="website">${has(image) ? `<meta property="og:image" content="${SITE}/img/${image}">` : ''}
${has(LOGO) ? `<link rel="icon" href="/img/${LOGO}">` : ''}<meta name="theme-color" content="#6e1f2a">
<link rel="preload" href="/fonts/barlow-condensed-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">${data ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body class="${cls}"><a class="skip" href="#main">Skip to content</a>
${NEWS_BAR}
<header><a class="brand" href="/">${has(LOGO) ? `<img src="/img/${LOGO}" alt="" width="48" height="48">` : ''}<span>The Wine Hustle</span></a>
<nav aria-label="Main">${NAV.map(([h, l]) => `<a href="${h}"${(/^\/collections\/./.test(url) ? h === '/producers/' : url.startsWith(h)) ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
<a class="cartlink" href="/cart/">Order <b data-count>0</b></a></header>
<main id="main">${main}</main>
<footer><div class="foot"><div><strong class="big">The Wine Hustle</strong><p>Spanish wine and olive oil, imported by Nicolás and Jose. Delivered across the Netherlands from Amsterdam.</p></div>
<nav aria-label="Shop"><h2>Shop</h2><a href="/collections/">Wines</a><a href="/producers/">Wineries</a><a href="/cart/">Your order</a><a href="/blogs/noticias/">Blog</a></nav>
<nav aria-label="Help"><h2>Help</h2><a href="/policies/shipping-policy/">Shipping</a><a href="/policies/refund-policy/">Returns</a><a href="/pages/contact/">Contact</a></nav>
<nav aria-label="Legal"><h2>Legal</h2><a href="/policies/terms-of-service/">Terms</a><a href="/policies/privacy-policy/">Privacy</a><a href="/policies/legal-notice/">Legal notice</a></nav></div>
<p class="fine">You must be 18 or older to order. ID is checked on delivery. The Wine Hustle V.O.F., KvK 96200987, BTW NL867510699B01.</p></footer>
<dialog id="age" aria-labelledby="ageq"><div data-ask><h2 id="ageq">Are you 18 or older?</h2><p>We sell wine, so we have to ask.</p><button class="btn" data-yes>Yes, I'm 18 or older</button><button class="plain" data-no>No, I'm under 18</button></div>
<div data-sorry hidden><h2>See you in a few years</h2><p>This shop is only for people aged 18 and over.</p></div></dialog>
${url === '/cart/' ? '' : DRAWER}${url === '/cart/' || cls === 'thanks' ? '' : SOMMELIER}
<p class="toast" role="status"></p><script type="module" src="/app.js"></script>${script ? `<script type="module" src="${script}"></script>` : ''}</body></html>`;
  const file = url.endsWith('.html') ? `dist${url}` : `dist${url}index.html`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  if (index) written.push(url);
}

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist');
fs.cpSync('static', 'dist', { recursive: true });
fs.copyFileSync('src/style.css', 'dist/style.css');
fs.copyFileSync('src/app.js', 'dist/app.js');
fs.copyFileSync('src/story.js', 'dist/story.js');
fs.copyFileSync('src/sommelier.js', 'dist/sommelier.js');
// The private stock page. It holds no data: that comes from /api/almacen, after the password.
fs.cpSync('src/almacen', 'dist/almacen', { recursive: true });
fs.copyFileSync('lib/pricing.mjs', 'dist/pricing.js');

// The one catalogue that both the cart and the payment function read.
const options = {};
for (const p of products) for (const o of p.options)
  options[o.id] = { name: `${p.name}${o.label ? ` (${o.label})` : ''}, ${by[p.producer].name}`, price: o.price, stock: o.stock, product: p.handle, title: `${p.name}, ${by[p.producer].name}`, units: o.units || 1 };
fs.writeFileSync('lib/catalogue.generated.mjs', `// Made by build.mjs from data/products.json. Do not edit.\nexport const options = ${JSON.stringify(options, null, 1)};\n`);
const forCart = Object.fromEntries(products.flatMap(p => p.options.map(o => [o.id,
  { name: options[o.id].name, price: o.price, stock: limitOf(o), url: `/products/${p.handle}/`, image: has(p.image) ? `/img/${p.image}` : null }])));
fs.writeFileSync('dist/catalogue.js', `export const options = ${JSON.stringify(forCart)};\n`);

// What the sommelier can suggest. It leaves out what is sold out when somebody asks.
const advice = read('sommelier').flatMap(a => {
  const p = products.find(x => x.handle === a.handle);
  if (!p || !priced(p)) return [];
  const html = `<li><a class="pic" href="/products/${p.handle}/" tabindex="-1" aria-hidden="true">${shot(p)}</a><div><h3><a href="/products/${p.handle}/">${esc(p.name)}</a></h3><p class="by">${esc(by[p.producer].name)}, ${esc(p.region)}</p><p>${esc(a.why)}</p><p class="with">Good with ${esc(a.food)}.</p><div class="buy"><span class="price">${euro(p.options[0].price)}</span>${stepper(p)}</div></div></li>`;
  return [{ id: p.options[0].id, maker: p.producer, price: p.options[0].price, meals: a.meals, styles: a.styles, extras: a.extras, html }];
});
fs.writeFileSync('dist/sommelier-wines.js', `export const wines = ${JSON.stringify(advice)};\n`);

// Home
const picks = ['canibal-tinto-bodega-malvajio', 'castes-nobres-alan-de-val', 'zumbral-bodegas-dimobe', 'americo-roble-espanol-bodegas-diez-gomez',
  'navajas-blanco-joven-bodegas-navajas', 'rosado-alan-de-val', 'maestro-vina-axarkia-bodegas-dimobe', 'malvajio-syrah-bodega-malvajio', 'a-costina-alan-de-val', 'americo-verdejo-sobre-lias-bodegas-diez-gomez']
  .map(h => products.find(p => p.handle === h)).filter(p => p && canBuy(p));
const STEPS = [
  [0, .5, 'My only regret in life? Not drinking more wine.', 'Scroll down and see how a bottle gets from a Spanish hillside to your door.'],
  [.5, 1.4, 'It starts with a stick in the ground', 'Every bottle begins as a young vine on a Spanish hillside.'],
  [1.4, 2.65, 'Then you wait', 'It takes years. Some vines at Bodegas Díez Gómez are over 140 years old.'],
  [2.65, 3.6, 'The sun does its bit', 'The grapes start small, green and sour. They end up dark and sweet.'],
  [3.6, 4.95, 'Picked by hand', 'The slopes at Bodegas Dimobe are so steep that there is no other way.'],
  [4.95, 6.7, 'Shoes off', 'This is how people pressed grapes for centuries.'],
  [6.7, 8.35, 'Now let it sleep', "Some of Dimobe's sweet wines spend twenty years in old casks."],
  [8.35, 9.75, 'Fill, cork, label', 'At Bodega Malvajío they stick the labels on one bottle at a time.'],
  [9.75, 11.35, 'Into the box', 'Packed so that nothing breaks on the way.'],
  [11.35, 13.35, 'Next stop, the Netherlands', 'It is about 2,300 km from Málaga to Amsterdam.'],
  [13.35, 14.65, 'It is raining, so we must be home', 'The wine lands with us in Amsterdam.'],
  [14.65, 16.1, 'Last stretch', 'We pack every order by hand and ship on Tuesdays and Saturdays.'],
  [16.1, 99, 'Salud! Or proost, as they say here', 'Now meet the people who make it.'],
];
const alphabetical = [...producers].sort((a, b) => a.name.localeCompare(b.name, 'es'));
const face = p => has(p.image) ? `<img src="/img/${p.image}" alt="" loading="lazy">` : `<span class="noimg">${bottle(winesOf(p.handle)[0]?.kind, p.name)}</span>`;
page('/', {
  title: 'Home', image: LOGO, cls: 'home', script: '/story.js',
  description: 'Spanish wine and olive oil from small family wineries in Málaga, Galicia, Toro and Rioja, delivered across the Netherlands.',
  data: { '@context': 'https://schema.org', '@type': 'OnlineStore', name: 'The Wine Hustle', legalName: 'The Wine Hustle V.O.F.', url: SITE },
  main: `<section id="story" aria-label="From the vine to your door"><div class="stage"><ol class="steps">${STEPS.map(([a, b, h, t], i) => `<li data-from="${a}" data-to="${b}"${i ? '' : ' class="on"'}>${i ? `<h2>${esc(h)}</h2>` : `<h1>${esc(h)}</h1>`}<p>${esc(t)}</p></li>`).join('')}</ol><a class="btn tostore" href="#wines">Go to the wines</a></div></section>
<section class="band" id="producers"><h2>The people who make it</h2><ul class="faces">${alphabetical.map(p => `<li><a href="/collections/${p.handle}/">${face(p)}<div><b>${esc(p.name)}</b> <span>${esc(p.zone)}</span></div></a></li>`).join('')}</ul></section>
<section class="band" id="wines"><div class="head"><h2>Pick a bottle</h2><a href="/collections/">See all ${products.length}</a></div><nav class="chips" aria-label="Wines by type">${Object.entries(KINDS).map(([k, l]) => `<a href="/collections/?type=${k}">${esc(l)}</a>`).join('')}</nav><ul class="shelf">${picks.map(card).join('')}</ul></section>
<section class="story"><div class="wrap two"><div><h2>The long shift from Málaga to Amsterdam</h2><p>We're Nicolás and Jose, two friends from Málaga who grew up with wine on the family table. Four years ago we moved to Amsterdam and, like most who emigrate, started at the very bottom: washing dishes.</p><p>Shift by shift, we worked our way up through every corner of hospitality, far from home, and turned all those hours into The Wine Hustle.</p><a class="btn" href="/pages/about-us/">Read our story</a></div>
${has('untitled-design.webp') ? '<img src="/img/untitled-design.webp" alt="Nicolás and Jose at the Dutch Chamber of Commerce" loading="lazy">' : ''}</div></section>`,
});

// Catalogue
const regions = [...new Set(products.map(p => p.region).filter(Boolean))].sort((a, b) => a.localeCompare(b));
const sorted = [...products].sort((a, b) => canBuy(b) - canBuy(a) || has(b.image) - has(a.image));
page('/collections/', {
  title: 'Wines and olive oil', description: `All ${products.length} Spanish wines and olive oils from The Wine Hustle. Filter by type, region and price.`,
  main: `<section class="band top"><h1>Wines and olive oil</h1><form id="filters" role="search"><fieldset class="chips"><legend>Type</legend>${[['', 'All'], ...Object.entries(KINDS)].map(([k, l], i) => `<label><input type="radio" id="type-${k || 'all'}" name="type" value="${k}"${i ? '' : ' checked'}><span>${esc(l)}</span></label>`).join('')}</fieldset><div class="filters"><label>Search<input type="search" id="q" name="q" placeholder="Grape, winery, region" autocomplete="off"></label>
<label>Region<select id="region" name="region"><option value="">All regions</option>${regions.map(r => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}</select></label>
<label>Sort by<select id="sort" name="sort"><option value="">Our order</option><option value="up">Price, low to high</option><option value="down">Price, high to low</option></select></label>
<label class="check"><input type="checkbox" id="in" name="in" value="1"> In stock only</label></div></form><p id="found" role="status">${products.length} products</p><ul class="shelf" id="list">${sorted.map(card).join('')}</ul>
<div id="none" hidden><h2>Nothing matches that</h2><button class="btn" id="clear" type="button">Clear the filters</button></div></section>`,
});

// Wineries
page('/producers/', {
  title: 'Wineries', description: 'The Spanish wineries and olive oil producers behind The Wine Hustle.',
  main: `<section class="band top"><h1>The people who make it</h1><ul class="makers">${alphabetical.filter(p => p.description).map(p => `<li><a href="/collections/${p.handle}/">${face(p)}<b>${esc(p.name)}</b></a><p>${esc(text(p.description.match(/<strong>([\s\S]*?)<\/strong>/)?.[1] || ''))}</p></li>`).join('')}</ul>
${alphabetical.every(p => p.description) ? '' : `<h2>Also on our shelves</h2><ul class="names">${alphabetical.filter(p => !p.description).map(p => `<li><a href="/collections/${p.handle}/">${esc(p.name)}</a></li>`).join('')}</ul>`}</section>`,
});
for (const p of producers) {
  const photo = has(p.image) && p.description;
  page(`/collections/${p.handle}/`, {
    title: p.name, image: p.image, description: text(p.description) || `Wines from ${p.name}, imported from Spain by The Wine Hustle.`,
    main: `<section class="band top maker${photo ? ' two' : ''}"><div><h1>${esc(p.name)}</h1><div class="prose">${p.description}</div></div>${photo ? `<img src="/img/${p.image}" alt="${esc(p.name)}">` : ''}</section><section class="band flush">${p.description ? `<h2>From ${esc(p.name)}</h2>` : ''}<ul class="shelf">${winesOf(p.handle).map(card).join('')}</ul></section>`,
  });
}

// Products
for (const p of products) {
  const maker = by[p.producer], buy = canBuy(p);
  const desc = text(p.description) || `${p.name} from ${maker.name}${p.region ? `, ${p.region}` : ''}. Imported from Spain by The Wine Hustle.`;
  const facts = p.facts.length ? p.facts : [['Winery', maker.name], ...(p.region ? [['Region', p.region]] : []), ['Bottle', p.size.replace('ml', ' ml')]];
  const more = winesOf(p.producer).filter(x => x !== p).sort((a, b) => canBuy(b) - canBuy(a)).slice(0, 4);
  const chooser = p.options.length > 1
    ? `<label>Format<select id="option" name="option">${p.options.map(o => `<option value="${o.id}">${esc(o.label)}, ${euro(o.price)}</option>`).join('')}</select></label>`
    : `<input type="hidden" name="option" value="${p.options[0].id}">`;
  const out = (words, attrs = '') => `<p class="out"${attrs}>${words}. <a href="/pages/contact/">Ask us when it lands</a></p>`;
  const action = priced(p)
    ? `<label class="qty" data-sale${buy ? '' : ' hidden'}>Quantity<input id="quantity" type="number" name="quantity" value="1" min="1" max="${limitOf(p.options[0]) || 1}" inputmode="numeric"></label><button class="btn" data-sale${buy ? '' : ' hidden'}>Add to order</button>${out('Sold out right now', ` data-gone${buy ? ' hidden' : ''}`)}`
    : out(soldOut(p) ? 'Sold out right now' : 'Coming soon');
  page(`/products/${p.handle}/`, {
    title: `${p.name}, ${maker.name}`, description: desc, image: p.image,
    data: priced(p) ? { '@context': 'https://schema.org', '@type': 'Product', name: `${p.name}, ${maker.name}`, description: desc.slice(0, 500), brand: { '@type': 'Brand', name: maker.name },
      ...(has(p.image) && { image: `${SITE}/img/${p.image}` }),
      offers: p.options.map(o => ({ '@type': 'Offer', price: (o.price / 100).toFixed(2), priceCurrency: 'EUR', url: `${SITE}/products/${p.handle}/`, availability: `https://schema.org/${limitOf(o) ? 'InStock' : 'OutOfStock'}` })) } : null,
    main: `<section class="product"><div class="shot k-${p.kind || 'none'}">${shot(p, true)}</div><div class="info"><p class="crumb"><a href="/collections/${maker.handle}/">${esc(maker.name)}</a></p><h1>${esc(p.name)}</h1>
<form class="order" data-order${ids(p)}>${chooser}${priced(p) ? `<p class="price">${euro(p.options[0].price)}</p>` : soldOut(p) ? '' : '<p class="price">Price soon</p>'}${action}</form>
${p.handle.startsWith('americo-verdejo') ? '<p class="offer">Take 6 and we knock €9 off your order.</p>' : ''}<dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${p.description ? `<div class="prose">${p.description}</div>` : ''}</div></section>
${more.length ? `<section class="band"><h2>More from ${esc(maker.name)}</h2><ul class="shelf">${more.map(card).join('')}</ul></section>` : ''}`,
  });
}

// Text pages
const prose = (h1, html, extra = '') => `<article class="band top read"><h1>${esc(h1)}</h1>${extra}<div class="prose">${html}</div></article>`;
const about = body(pages.about).replace(/^<h2>[\s\S]*?<\/h2>/, '').replace(/h4>/g, 'h2>')
  .replace(/<p><em>Explore the selection →<\/em><\/p>/, '<p><a class="btn" href="/collections/">See the wines</a></p>');
page('/pages/about-us/', {
  title: 'Our story', description: 'Nicolás and Jose, two friends from Málaga, and how they started The Wine Hustle in Amsterdam.', image: 'untitled-design.webp',
  main: `${has('aerial-view-of-sierra-de-mijas-1.webp') ? '<img class="wide" src="/img/aerial-view-of-sierra-de-mijas-1.webp" alt="The Sierra de Mijas and the Málaga coast from the air">' : ''}${prose('The long shift from Málaga to Amsterdam', about)}`,
});
// Netlify Forms reads this form when it publishes the site, and takes off data-netlify once form detection is on in Netlify.
// app.js looks at that, so nobody is told a message was sent when nothing is listening.
const MAIL = CONTACT || pages.policies['contact-information'].match(/mailto:([^"]+)"/)[1];
page('/pages/contact/', {
  title: 'Contact', description: 'Questions about a wine or an order? Send a message to The Wine Hustle in Amsterdam.',
  main: prose('Talk Spanish wine with us', `<p>Got a question about a wine or an order? Write to us here. We usually reply within 1 to 2 working days.</p>
<form id="contact" name="contact" method="POST" action="/message-sent/" data-netlify="true" netlify-honeypot="website">
<input type="hidden" name="subject" value="Message from the website (%{submissionId})"><p hidden><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></p>
<label>Name <input name="name" autocomplete="name" maxlength="100" required></label><label>Email <input type="email" name="email" autocomplete="email" maxlength="200" required></label>
<label>Message <textarea name="message" rows="6" maxlength="5000" required></textarea></label>
<button class="btn">Send message</button><p id="sent" role="status"></p><p class="hint">We only use this to answer you. See our <a href="/policies/privacy-policy/">privacy page</a>.</p></form>
<h2>Company details</h2><p>The Wine Hustle V.O.F.<br>Matenesse-hof 26, Amsterdam, The Netherlands<br><a href="mailto:${esc(MAIL)}">${esc(MAIL)}</a><br>KvK 96200987<br>BTW NL867510699B01</p>`),
});
page('/message-sent/', { title: 'Message sent', index: false, description: 'Your message is on its way.', main: prose('Thank you, we have your message', '<p>We usually reply within 1 to 2 working days.</p><p><a class="btn" href="/collections/">See the wines</a></p>') });
const day = d => new Date(`${d}T12:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
page('/blogs/noticias/', {
  title: 'Blog', description: 'Stories about the Spanish wineries behind our bottles.',
  main: `<section class="band top"><h1>Meet our suppliers</h1><ul class="posts">${articles.map(a => `<li><a href="/blogs/noticias/${a.handle}/">${has(a.image) ? `<img src="/img/${a.image}" alt="" loading="lazy">` : `<span class="noimg">${bottle('red')}</span>`}<b>${esc(a.title)}</b></a><p>${esc(a.summary)}</p></li>`).join('')}</ul></section>`,
});
for (const a of articles) page(`/blogs/noticias/${a.handle}/`, {
  title: a.title, description: a.summary, image: a.image,
  data: { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: a.title, datePublished: a.date, author: { '@type': 'Organization', name: 'The Wine Hustle' } },
  main: prose(a.title, body(a.body).replace(/h3>/g, 'h2>'), `<p class="date">${day(a.date)}</p>${has(a.image) ? `<img class="lead" src="/img/${a.image}" alt="">` : ''}`),
});

// Legal. The privacy text is new because the old one described the old shop platform.
const PRIVACY = `<p>The Wine Hustle V.O.F., Matenesse-hof 26, Amsterdam, runs this website and decides how your data is used. For questions or requests, see our <a href="/pages/contact/">contact page</a>.</p>
<h2>What we use and why</h2><ul><li><b>Your order:</b> name, email, phone number, delivery address and what you bought. We need this to deliver your order and to handle returns.</li><li><b>Your confirmation that you are 18 or older:</b> we need this because the law requires it when we sell alcohol.</li><li><b>Your payment:</b> Stripe handles it. We see that you paid, but never your full card number.</li><li><b>Your message:</b> if you write to us through the contact form, we use your name and email to answer you.</li></ul>
<h2>Who receives it</h2><ul><li>Stripe, for payments.</li><li>PostNL, to deliver your parcel and check ID at the door.</li><li>Netlify, which hosts this website and processes technical data such as your IP address. It also receives the messages from our contact form.</li></ul><p>Some of these companies may process data outside the European Economic Area, under the safeguards that EU law requires.</p>
<h2>How long we keep it</h2><p>Dutch tax law requires us to keep order records for 7 years. We delete other messages when we no longer need them.</p>
<h2>Cookies</h2><p>This website sets no tracking or advertising cookies. Your browser stores a few things on your own device: the bottles in your order, how many we have in stock, that you confirmed your age and, while you pay, the number of your order. Stripe's payment page has its own cookie notice.</p>
<h2>Your rights</h2><p>You can ask to see, correct, delete or move your data, or object to how we use it. You can also complain to the Dutch data protection authority, the Autoriteit Persoonsgegevens.</p>`;
const legal = { 'shipping-policy': 'Shipping', 'refund-policy': 'Returns and refunds', 'terms-of-service': 'Terms of service', 'legal-notice': 'Legal notice' };
for (const [k, t] of Object.entries(legal)) {
  const html = pages.policies[k].replace(/^\s*<h2>[\s\S]*?<\/h2>/, '').replace(/h3>/g, 'h2>')
    .replace(/\[Returns &amp; Refunds policy\]/g, '<a href="/policies/refund-policy/">Returns &amp; Refunds policy</a>');
  page(`/policies/${k}/`, { title: t, description: `${t} of The Wine Hustle V.O.F., Amsterdam.`, main: prose(t, html) });
}
page('/policies/privacy-policy/', { title: 'Privacy', description: 'How The Wine Hustle uses your personal data.', main: prose('Privacy', PRIVACY) });

// Order
page('/cart/', {
  title: 'Your order', index: false, description: 'Your order at The Wine Hustle.',
  main: `<section class="band top"><h1>Your order</h1><noscript><p>Turn on JavaScript to order.</p></noscript>
${ORDER}</section>`,
});
page('/thank-you/', { title: 'Thank you', index: false, cls: 'thanks', description: 'Your order is in.', main: prose('Thank you, your order is in', `<p>We pack by hand and ship every Tuesday and Saturday. When your parcel leaves, you get a track and trace link.</p><p>Have your ID ready: the courier checks that the person at the door is 18 or older.</p><p><a class="btn" href="/blogs/noticias/">Read about the wineries</a></p>`) });
page('/404.html', { title: 'Page not found', index: false, description: 'This page does not exist.', main: prose('This bottle is empty', '<p>The page you were looking for does not exist or has moved.</p><p><a class="btn" href="/collections/">See the wines</a></p>') });

fs.writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${written.map(u => `<url><loc>${SITE}${u}</loc></url>`).join('')}</urlset>\n`);
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`${written.length} pages built. ${products.filter(p => !has(p.image)).length} of ${products.length} products show a drawn bottle because they have no photo.`);
