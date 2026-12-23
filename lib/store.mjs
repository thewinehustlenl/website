// Where the stock is kept: one JSON document in Netlify Blobs. Every change reads it, applies a rule and writes it back
// only if nobody else changed it meanwhile, so two sales at the same moment can never take the same bottle.
import { getStore } from '@netlify/blobs';
import { empty, sell } from './stock.mjs';
import { stripe } from './stripe.mjs';

const KEY = 'stock';
// Previews of the site get their own stock, so trying something there never touches the real one.
export const open = context => getStore({ name: context?.deploy?.context === 'production' ? 'almacen' : 'almacen-pruebas', consistency: 'strong' });
export const read = async store => (await store.get(KEY, { type: 'json' })) || empty();

export async function update(store, change) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const found = await store.getWithMetadata(KEY, { type: 'json' });
    const state = found?.data || empty(), before = JSON.stringify(state), today = new Date().toISOString().slice(0, 10);
    change(state);
    if (JSON.stringify(state) === before) return state;
    const { dia } = state;
    state.dia = today;
    const { modified } = await store.setJSON(KEY, state, found ? { onlyIfMatch: found.etag } : { onlyIfNew: true });
    if (modified) {
      // The first change of each day keeps a copy of how everything was before it.
      if (found && dia !== today) await store.set(`copias/${today}`, before).catch(e => console.error('copy', e.message));
      return state;
    }
    await new Promise(r => setTimeout(r, 30 + Math.random() * 120 * (attempt + 1)));
  }
  throw new Error('The stock is busy');
}

const LATER = 6 * 3600e3;
const release = (store, id) => update(store, s => { delete s.reservas[id]; });

/** Asks Stripe how an order ended and sells or frees its bottles. Safe to call twice. leave: the customer came back without paying. */
export async function settle(store, id, { leave = false } = {}) {
  const order = (await read(store)).reservas[id];
  if (!order) return 'gone';
  if (!order.sesion) { if (order.hasta < Date.now()) await release(store, id); return 'open'; }
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return 'open';
  const path = `checkout/sessions/${order.sesion}`, look = () => stripe(`${path}?expand[]=payment_intent`, null, key);
  let session;
  try {
    session = await look();
    if (session.status === 'open' && leave) { await stripe(`${path}/expire`, {}, key).catch(() => {}); session = await look(); }
  } catch (e) {
    if (e.code !== 'resource_missing') throw e;
    session = { status: 'expired' }; // made with another key, for example a test payment from before going live
  }
  if (session.status === 'expired') { await release(store, id); return 'left'; }
  if (session.status !== 'complete') return 'open';
  if (session.payment_status !== 'unpaid') { await update(store, s => sell(s, id, { test: session.livemode === false })); return 'paid'; }
  if (['canceled', 'requires_payment_method'].includes(session.payment_intent?.status)) { await release(store, id); return 'left'; }
  await update(store, s => { if (s.reservas[id]) s.reservas[id].hasta = Date.now() + LATER; }); // the bank is still working on it
  return 'waiting';
}

/** Settles orders whose time to pay is over, for people who closed the page. all: also the ones still open. */
export async function sweep(store, { all = false } = {}) {
  const state = await read(store), due = Object.entries(state.reservas).filter(([, r]) => all || r.hasta < Date.now());
  if (!due.length) return state;
  await Promise.all(due.map(([id]) => settle(store, id).catch(e => console.error('settle', id, e.message))));
  return read(store);
}
