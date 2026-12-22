// Opens a Stripe payment page for the cart. Needs STRIPE_SECRET_KEY in Netlify's environment variables.
import { options } from '../../lib/catalogue.generated.mjs';
import { priceCart } from '../../lib/pricing.mjs';

const reply = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

function flatten(value, prefix = '', out = new URLSearchParams()) {
  for (const [key, v] of Object.entries(value)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (v !== null && typeof v === 'object') flatten(v, name, out);
    else if (v !== undefined) out.append(name, String(v));
  }
  return out;
}

async function stripe(path, params, key) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'stripe-version': '2026-12-16.endive' },
    body: flatten(params),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Stripe ${path}: ${data.error?.message || response.status}`);
  return data;
}

export default async request => {
  if (request.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  const site = new URL(request.url).origin;
  const from = request.headers.get('origin');
  if (from && from !== site) return reply(403, { error: 'Not allowed' });

  let body;
  try { body = await request.json(); } catch { return reply(400, { error: 'We could not read your order.' }); }
  if (body?.adult !== true) return reply(400, { error: 'Please confirm that you are 18 or older.' });

  const wanted = body.cart && typeof body.cart === 'object' ? body.cart : {};
  const order = priceCart(wanted, options);
  if (!order.lines.length) return reply(400, { error: 'Your order is empty.' });
  const changed = Object.entries(wanted).some(([id, q]) => order.lines.find(l => l.id === id)?.quantity !== q);
  if (changed) return reply(409, { error: 'Stock changed for one of your bottles. Reload the page to see your updated order.' });

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return reply(503, { error: 'Online payment is not switched on yet. Please contact us to order.' });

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
      metadata: { age_confirmed: new Date().toISOString() },
      success_url: `${site}/thank-you/`,
      cancel_url: `${site}/cart/`,
    }, key);
    return reply(200, { url: session.url });
  } catch (error) {
    console.error(error.message);
    return reply(502, { error: 'The payment page did not open. Please try again in a moment.' });
  }
};

export const config = { path: '/api/checkout' };
