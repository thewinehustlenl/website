// Opens a Stripe payment page for the cart. Once the shared stock is switched on, it first sets the bottles apart. Needs STRIPE_SECRET_KEY in Netlify's environment variables.
import { options } from '../../lib/catalogue.generated.mjs';
import { priceCart } from '../../lib/pricing.mjs';
import { foreign, reply } from '../../lib/session.mjs';
import { forShop, Problem, reserve } from '../../lib/stock.mjs';
import { open, settle, sweep, update } from '../../lib/store.mjs';
import { stripe } from '../../lib/stripe.mjs';
import { shopView } from './stock.mjs';

const HOLD = 31 * 60; // seconds the bottles wait while somebody pays; Stripe needs at least 30 minutes

export default async (request, context) => {
  if (request.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  const site = new URL(request.url).origin;
  if (foreign(request)) return reply(403, { error: 'Not allowed' });

  let body;
  try { body = await request.json(); } catch { return reply(400, { error: 'We could not read your order.' }); }
  if (body?.adult !== true) return reply(400, { error: 'Please confirm that you are 18 or older.' });

  const key = process.env.STRIPE_SECRET_KEY, id = crypto.randomUUID(), until = Math.floor(Date.now() / 1000) + HOLD;
  let store, state;
  try {
    store = open(context);
    // The customer went to pay before and came back: free those bottles first, so they do not compete with themselves.
    if (/^[0-9a-f-]{36}$/.test(body.previous)) await settle(store, body.previous, { leave: true });
    state = await sweep(store);
  } catch (error) {
    console.error(error.message);
    return reply(502, { error: 'We could not check our stock. Please try again in a moment.' });
  }
  const live = state.activo ? forShop(state, options) : null;
  const catalogue = live ? Object.fromEntries(Object.entries(options).map(([k, o]) => [k, { ...o, stock: live[k] }])) : options;

  const wanted = body.cart && typeof body.cart === 'object' ? body.cart : {};
  const order = priceCart(wanted, catalogue);
  const changed = Object.entries(wanted).some(([k, q]) => order.lines.find(l => l.id === k)?.quantity !== q);
  const short = now => live
    ? reply(409, { error: 'Somebody was faster: we have fewer bottles left. We updated your order, please check it.', stock: shopView(now) })
    : reply(409, { error: 'Stock changed for one of your bottles. Reload the page to see your updated order.' });
  if (changed) return short(state);
  if (!order.lines.length) return reply(400, { error: 'Your order is empty.' });
  if (!key) return reply(503, { error: 'Online payment is not switched on yet. Please contact us to order.' });

  if (live) {
    try { await update(store, s => reserve(s, id, order.lines, options, (until + 60) * 1000)); }
    catch (error) {
      if (error instanceof Problem) return short(await sweep(store));
      console.error(error.message);
      return reply(502, { error: 'We could not check our stock. Please try again in a moment.' });
    }
  }

  try {
    const discounts = order.discount
      ? { 0: { coupon: (await stripe('coupons', { amount_off: order.discount, currency: 'eur', duration: 'once',
          max_redemptions: 1, name: order.offers.map(o => o.label).join(', ').slice(0, 40) }, key)).id } }
      : undefined;
    const session = await stripe('checkout/sessions', {
      mode: 'payment',
      locale: 'auto',
      line_items: order.lines.map(l => ({
        quantity: l.quantity,
        price_data: { currency: 'eur', unit_amount: l.price, product_data: { name: l.name } },
      })),
      discounts,
      shipping_address_collection: { allowed_countries: ['NL'] },
      shipping_options: [{ shipping_rate_data: {
        type: 'fixed_amount',
        display_name: order.shipping ? 'PostNL, ID check 18+' : 'Free delivery, PostNL, ID check 18+',
        fixed_amount: { amount: order.shipping, currency: 'eur' },
      } }],
      phone_number_collection: { enabled: true },
      custom_text: { submit: { message: 'You must be 18 or older. The courier checks ID at the door.' } },
      metadata: { age_confirmed: new Date().toISOString(), ...(live && { order: id }) },
      expires_at: live ? until : undefined,
      success_url: `${site}/thank-you/${live ? `?order=${id}` : ''}`,
      cancel_url: `${site}/cart/`,
    }, key);
    if (live) await update(store, s => { s.reservas[id].sesion = session.id; });
    return reply(200, { url: session.url, ...(live && { order: id }) });
  } catch (error) {
    console.error(error.message);
    // The customer never saw a payment page, so the bottles can go back at once.
    if (live) await update(store, s => { delete s.reservas[id]; }).catch(e => console.error(e.message));
    return reply(502, { error: 'The payment page did not open. Please try again in a moment.' });
  }
};

export const config = { path: '/api/checkout', rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
