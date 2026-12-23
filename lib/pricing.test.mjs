import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { priceCart } from './pricing.mjs';
import { fakeBlobs, fakeStripe } from './fake-services.mjs';
import { options } from './catalogue.generated.mjs';
import checkout from '../netlify/functions/checkout.mjs';

const verdejo = 'americo-verdejo-sobre-lias-bodegas-diez-gomez', mencia = 'mencia-alan-de-val';
const post = (body, headers = {}) => checkout(new Request('https://shop.test/api/checkout', { method: 'POST', body: JSON.stringify(body), headers }), {});
let stop;
before(async () => { stop = await fakeBlobs(); });
after(() => stop());

test('delivery is charged under 75 euro and free from 75', () => {
  assert.equal(priceCart({ [mencia]: 5 }, options).shipping, 495);
  assert.equal(priceCart({ [mencia]: 6 }, options).shipping, 0);
  assert.equal(priceCart({ x: 1 }, { x: { name: 'x', price: 7500, stock: null } }).shipping, 0);
});
test('verdejo offer applies once from 6 bottles', () => {
  assert.equal(priceCart({ [verdejo]: 5 }, options).discount, 0);
  assert.equal(priceCart({ [verdejo]: 12 }, options).discount, 900);
});
test('sold out, unpriced, negative and unknown items are dropped, stock is a ceiling', () => {
  assert.equal(priceCart({ 'godello-alan-de-val': 1, 'cerro-de-la-capellania-sopla-poniente': 1, [mencia]: -2, nope: 1, constructor: 1 }, options).lines.length, 0);
  assert.equal(priceCart({ 'canibal-tinto-bodega-malvajio': 50 }, options).lines[0].quantity, 6);
});
test('checkout refuses bad requests', async () => {
  assert.equal((await post({ cart: { [mencia]: 1 } })).status, 400);
  assert.equal((await post({ cart: {}, adult: true })).status, 400);
  assert.equal((await post({ cart: { [mencia]: 1 }, adult: true }, { origin: 'https://evil.test' })).status, 403);
  assert.equal((await post({ cart: { 'canibal-tinto-bodega-malvajio': 50 }, adult: true })).status, 409);
  delete process.env.STRIPE_SECRET_KEY;
  assert.equal((await post({ cart: { [mencia]: 1 }, adult: true })).status, 503);
});
test('checkout sends our own prices to Stripe', async t => {
  process.env.STRIPE_SECRET_KEY = 'placeholder';
  const { calls, stop: stopStripe } = fakeStripe();
  t.after(stopStripe);
  const r = await post({ cart: { [verdejo]: 6 }, adult: true, price: 1 });
  assert.deepEqual(await r.json(), { url: 'https://checkout.stripe.com/cs_1' });
  assert.equal(calls[0][1].get('amount_off'), '900');
  const s = calls[1][1];
  assert.equal(s.get('line_items[0][price_data][unit_amount]'), '1300');
  assert.equal(s.get('discounts[0][coupon]'), 'c1');
  assert.equal(s.get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'), '495');
  assert.equal(s.get('shipping_address_collection[allowed_countries][0]'), 'NL');
});
