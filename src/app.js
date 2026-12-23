import { options } from '/catalogue.js';
import { priceCart, limitOf, FREE_SHIPPING_FROM } from '/pricing.js';

const $ = (s, el = document) => el.querySelector(s);
const euro = c => '€' + (c / 100).toFixed(2);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked: still works on this page */ } },
};
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// 18+ question
const age = $('#age');
if (!store.get('twh-adult')) {
  age.showModal();
  age.addEventListener('cancel', e => e.preventDefault());
  $('[data-yes]').onclick = () => { store.set('twh-adult', true); age.close(); };
  $('[data-no]').onclick = () => { $('[data-ask]').hidden = true; $('[data-sorry]').hidden = false; };
}

// Order
let cart = store.get('twh-cart') || {};
const count = () => {
  const n = priceCart(cart, options).lines.reduce((s, l) => s + l.quantity, 0);
  for (const b of document.querySelectorAll('[data-count]')) b.textContent = n;
  for (const s of document.querySelectorAll('[data-step]')) {
    const q = cart[s.dataset.step] || 0;
    $('[data-less]', s).hidden = $('output', s).hidden = !q; $('output', s).textContent = q;
    $('[data-more]', s).textContent = q ? '+' : 'Add'; s.classList.toggle('on', q > 0);
  }
};
let draw = () => {}; // fills in the order list, set further down
const save = () => { store.set('twh-cart', cart); count(); };
let timer;
function toast(message) {
  const t = $('.toast');
  t.replaceChildren(message, ' ', el('a', { href: '/cart/', textContent: 'See your order' }));
  t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4500);
}
const left = () => { const o = priceCart(cart, options), l = FREE_SHIPPING_FROM - o.subtotal + o.discount; return l > 0 ? `${euro(l)} more and delivery is free.` : 'Delivery is free.'; };
function add(id, quantity) {
  const o = options[id]; if (!o) return;
  const had = cart[id] || 0, max = limitOf(o), next = Math.min(had + quantity, max);
  cart[id] = next; save(); draw();
  toast(next === had ? `Your order already has all ${max} we can sell.` : next < had + quantity ? `Only ${max} available, so your order now has ${max}.` : `Added: ${o.name}. ${left()}`);
}
document.addEventListener('click', e => {
  const step = e.target.closest('[data-step]'), id = step?.dataset.step;
  if (e.target.closest('[data-more]')) add(id, 1);
  if (e.target.closest('[data-less]')) { cart[id] -= 1; if (cart[id] < 1) { delete cart[id]; $('[data-more]', step).focus(); } save(); draw(); }
});
const order = $('[data-order]');
if (order) {
  const choice = order.elements.option, qty = order.elements.quantity;
  choice.addEventListener('change', () => { $('.price', order).textContent = euro(options[choice.value].price); if (qty) qty.max = limitOf(options[choice.value]); });
  order.addEventListener('submit', e => { e.preventDefault(); if (qty) add(choice.value, Math.max(1, Math.floor(+qty.value) || 1)); });
}

// Catalogue filters, kept in the address so a filtered view can be shared
const filters = $('#filters');
if (filters) {
  const list = $('#list'), cards = [...list.children], f = filters.elements;
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const hay = new Map(cards.map(c => [c, plain(c.dataset.text)]));
  const start = new URLSearchParams(location.search);
  for (const k of ['q', 'type', 'region', 'sort']) if (start.get(k)) f[k].value = start.get(k);
  f.in.checked = start.has('in');
  const price = c => +c.dataset.price;
  const apply = () => {
    const words = plain(f.q.value).split(/\s+/).filter(Boolean);
    for (const c of cards) c.hidden = !(words.every(w => hay.get(c).includes(w))
      && (!f.type.value || c.dataset.kind === f.type.value)
      && (!f.region.value || c.dataset.region === f.region.value)
      && (!f.in.checked || c.dataset.in === '1'));
    const shown = cards.filter(c => !c.hidden).length;
    const dir = { up: 1, down: -1 }[f.sort.value];
    list.append(...(dir ? [...cards].sort((a, b) => !price(a) - !price(b) || dir * (price(a) - price(b))) : cards));
    $('#found').textContent = shown === 1 ? '1 product' : `${shown} products`;
    $('#none').hidden = shown > 0;
    const q = new URLSearchParams([...new FormData(filters)].filter(([, v]) => v));
    history.replaceState(null, '', q.size ? `?${q}` : location.pathname);
  };
  filters.addEventListener('input', apply);
  filters.addEventListener('submit', e => e.preventDefault());
  $('#clear').onclick = () => { for (const k of ['q', 'type', 'region', 'sort']) f[k].value = ''; f.in.checked = false; apply(); f.q.focus(); };
  apply();
}

// The order: in the side panel, or on its own page at /cart/
const pay = $('#pay');
if (pay) {
  const set = (id, quantity) => { cart[id] = quantity; draw(); };
  draw = () => {
    const o = priceCart(cart, options);
    cart = Object.fromEntries(o.lines.map(l => [l.id, l.quantity])); save();
    $('#empty').hidden = o.lines.length > 0; $('#cart').hidden = !o.lines.length;
    $('#lines').replaceChildren(...o.lines.map(l => {
      const input = el('input', { type: 'number', min: 1, max: limitOf(l), value: l.quantity, id: `q-${l.id}`, inputMode: 'numeric' });
      input.setAttribute('aria-label', `Quantity of ${l.name}`);
      input.onchange = () => { set(l.id, Math.min(Math.max(1, Math.floor(+input.value) || 1), limitOf(l))); document.getElementById(input.id)?.focus(); };
      const nudge = (by, sign, label) => {
        const b = el('button', { type: 'button', textContent: sign, id: `${by < 0 ? 'less' : 'more'}-${l.id}`, disabled: l.quantity + by < 1 || l.quantity + by > limitOf(l) });
        b.setAttribute('aria-label', `${label} ${l.name}`);
        b.onclick = () => { set(l.id, l.quantity + by); const again = document.getElementById(b.id); (again?.disabled ? document.getElementById(input.id) : again)?.focus(); };
        return b;
      };
      const remove = el('button', { type: 'button', className: 'plain', textContent: 'Remove' });
      remove.setAttribute('aria-label', `Remove ${l.name}`);
      remove.onclick = () => { delete cart[l.id]; draw(); ($('#lines .plain') || $('#empty .btn')).focus(); };
      return el('li', {}, l.image ? el('img', { src: l.image, alt: '' }) : el('span', { className: 'dot' }),
        el('div', {}, el('a', { href: l.url, textContent: l.name }), el('small', { textContent: `${euro(l.price)} each` })), el('div', { className: 'step on' }, nudge(-1, '−', 'One less of'), input, nudge(1, '+', 'One more of')), el('b', { textContent: euro(l.total) }), remove);
    }));
    const row = (k, v) => [el('dt', { textContent: k }), el('dd', { textContent: v })];
    $('#sums').replaceChildren(...row('Subtotal', euro(o.subtotal)), ...o.offers.flatMap(x => row(x.label, '−' + euro(x.off))),
      ...row('Delivery', o.shipping ? euro(o.shipping) : 'Free'), ...row('Total, BTW included', euro(o.total)));
    const left = FREE_SHIPPING_FROM - o.subtotal + o.discount;
    $('#nudge').textContent = left > 0 ? `${euro(left)} more and delivery is free.` : 'Full! Delivery is free.';
    const gauge = $('.gauge');
    gauge.style.setProperty('--left', Math.max(0, left / FREE_SHIPPING_FROM));
    gauge.classList.toggle('full', left <= 0);
  };
  draw();
  // Back from the payment page, or changed in another tab: show the order as it is now.
  const refresh = () => { cart = store.get('twh-cart') || {}; draw(); };
  window.addEventListener('pageshow', e => { if (!e.persisted) return; refresh(); $('.btn', pay).disabled = false; $('.btn', pay).textContent = 'Order and pay'; });
  window.addEventListener('storage', e => { if (e.key === 'twh-cart') refresh(); });
  pay.addEventListener('submit', async e => {
    e.preventDefault();
    const button = $('.btn', pay), problem = $('#problem');
    button.disabled = true; button.textContent = 'Opening the payment page…'; problem.textContent = '';
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cart, adult: $('#adult').checked }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.url) throw new Error(data.error || 'The payment page did not open. Please try again in a moment.');
      location.assign(data.url); return;
    } catch (err) { problem.textContent = err instanceof TypeError ? 'No connection. Check your internet and try again.' : err.message; }
    button.disabled = false; button.textContent = 'Order and pay';
  });
}
if (document.body.classList.contains('thanks')) { cart = {}; save(); draw(); }
count();

// Side panel: every link to the order opens it, so nobody leaves the page they are on
const drawer = $('#drawer');
if (drawer) {
  const close = async () => {
    drawer.classList.add('closing');
    await Promise.allSettled(drawer.getAnimations().map(a => a.finished));
    drawer.classList.remove('closing'); drawer.close();
  };
  document.addEventListener('click', e => {
    if (!e.target.closest('a[href="/cart/"]') || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); $('.toast').classList.remove('on'); draw();
    if (!drawer.open) drawer.showModal();
  });
  drawer.addEventListener('cancel', e => { e.preventDefault(); close(); });
  drawer.addEventListener('click', e => { if (e.target === drawer || e.target.closest('.close')) close(); });
}

// Producers: each one fades in as it scrolls into view, picture first and name after. The delays are in the CSS.
const faces = document.querySelector('.faces');
if (faces && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  faces.classList.add('waiting');
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    const show = () => e.target.classList.add('in'), img = e.target.querySelector('img');
    if (img && !img.complete) { img.onload = img.onerror = show; setTimeout(show, 1200); } else show();
  }), { rootMargin: '0px 0px -12% 0px', threshold: .15 });
  faces.querySelectorAll('li').forEach(li => seen.observe(li));
}

// Contact form
const contact = $('#contact');
if (contact) contact.addEventListener('submit', async e => {
  e.preventDefault();
  const say = $('#sent'), send = $('.btn', contact), mail = $('a[href^="mailto:"]').textContent;
  say.className = ''; say.textContent = 'Sending…'; send.disabled = true;
  try {
    if (contact.hasAttribute('data-netlify')) throw new Error('form detection is off');
    const answer = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(contact)) });
    if (!answer.ok) throw new Error(answer.status);
    contact.reset(); say.textContent = 'Thank you, we have your message. We usually reply within 1 to 2 working days.';
  } catch { say.className = 'bad'; say.textContent = `Your message was not sent. Please email us at ${mail}.`; }
  send.disabled = false;
});

// Sommelier: loaded the first time somebody opens it. The answers stay for this visit, so the wines are still there on the next page.
const ask = $('.ask'), sommelier = $('#sommelier');
if (ask) {
  const saved = () => { try { return JSON.parse(sessionStorage.getItem('twh-sommelier')); } catch { return null; } };
  const keep = a => { try { a ? sessionStorage.setItem('twh-sommelier', JSON.stringify(a)) : sessionStorage.removeItem('twh-sommelier'); } catch { /* works without it */ } };
  const open = on => { if (on) sommelier.show(); else { sommelier.close(); ask.focus({ preventScroll: true }); } ask.setAttribute('aria-expanded', on); };
  let ready = false;
  ask.onclick = async () => {
    if (sommelier.open) return open(false);
    const talk = $('.talk', sommelier); open(true);
    if (ready) return;
    try { const { start } = await import('/sommelier.js'); start(talk, { sync: count, saved: saved(), keep }); ready = true; }
    catch { talk.textContent = 'The sommelier did not load. Please try again.'; }
  };
  $('.close', sommelier).onclick = () => open(false);
  sommelier.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
}
