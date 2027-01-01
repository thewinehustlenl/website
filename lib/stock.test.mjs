import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeBlobs, fakeStripe } from './fake-services.mjs';
import { empty } from './stock.mjs';
import { open, read, update } from './store.mjs';
import checkout from '../netlify/functions/checkout.mjs';
import stock from '../netlify/functions/stock.mjs';
import order from '../netlify/functions/order.mjs';
import almacen from '../netlify/functions/almacen.mjs';
import entrar from '../netlify/functions/almacen-entrar.mjs';

const context = { deploy: { context: 'production' } }, CLAVE = 'una clave de prueba';
const mencia = 'mencia-alan-de-val', oil = 'miluma-extra-virgin-olive-oil-5l';
const wine = (id, web, botellas, more) => ({ id, web, botellas, nombre: id, bodega: 'B', porCaja: 6, coste: 5, orden: 1, alerta: false, minCajas: 5, zona: '', denominacion: '', formato: '75 cl', ...more });
let stopBlobs, stripe, store, cookie;
before(async () => { stopBlobs = await fakeBlobs(); stripe = fakeStripe(); store = open(context); process.env.STRIPE_SECRET_KEY = 'placeholder'; process.env.STOCK_PASSWORD = CLAVE; });
after(async () => { stripe.stop(); await stopBlobs(); });
beforeEach(async () => {
  stripe.sessions = {}; stripe.calls = []; stripe.down = false;
  await update(store, s => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, empty(), { activo: true, vinos: [wine('m', mencia, 10), wine('o', oil, 4)] }); });
  cookie = (await entrar(post({ clave: CLAVE }))).headers.get('set-cookie').split(';')[0];
});
const post = (body, headers = {}) => new Request('https://shop.test/api/x', { method: 'POST', body: JSON.stringify(body), headers });
const buy = async (cart, more) => { const r = await checkout(post({ cart, adult: true, ...more }), context); return { status: r.status, ...await r.json() }; };
const back = async (id, leave) => (await order(post({ id, leave }), context)).json();
const shop = async () => (await stock(new Request('https://shop.test/api/stock'), context)).json();
const act = async (accion, more, headers = { cookie }) => { const r = await almacen(post({ accion, ...more }, headers), context); return { status: r.status, ...await r.json() }; };
const bottles = async id => (await read(store)).vinos.find(v => v.id === id).botellas;

test('a paid order leaves the stock once and appears as a delivery to the online shop', async () => {
  const { order: id } = await buy({ [mencia]: 3 });
  assert.equal((await shop()).options[mencia], 7, 'set apart while paying');
  assert.equal(await bottles('m'), 10);
  stripe.pay('cs_1');
  const results = await Promise.all([back(id), back(id), back(id)]);
  assert.ok(results.some(r => r.result === 'paid'));
  assert.equal(await bottles('m'), 7);
  const { movimientos } = await read(store);
  assert.equal(movimientos.length, 1);
  assert.deepEqual([movimientos[0].delta, movimientos[0].tipo, movimientos[0].cliente, movimientos[0].coste], [-3, 'salida', 'Tienda online', 5]);
});
test('two people cannot buy the last bottles, whoever is faster', async () => {
  const all = await Promise.all(Array.from({ length: 6 }, () => buy({ [mencia]: 4 })));
  assert.equal(all.filter(r => r.url).length, 2);
  const lost = all.find(r => !r.url);
  assert.equal(lost.status, 409);
  assert.equal(lost.stock.options[mencia], 2);
});
test('packs count as several bottles of the same product', async () => {
  assert.deepEqual([(await shop()).options[`${oil}--1-pack`], (await shop()).options[`${oil}--3-pack`]], [4, 1]);
  assert.equal((await buy({ [`${oil}--1-pack`]: 2, [`${oil}--3-pack`]: 1 })).status, 409);
  assert.equal((await buy({ [`${oil}--1-pack`]: 1, [`${oil}--3-pack`]: 1 })).status, 200);
  assert.equal((await shop()).options[`${oil}--1-pack`], 0);
});
test('coming back without paying frees the bottles, and trying again does not compete with itself', async () => {
  const first = await buy({ [mencia]: 10 });
  assert.equal((await buy({ [mencia]: 10 })).status, 409);
  const again = await buy({ [mencia]: 10 }, { previous: first.order });
  assert.equal(again.status, 200);
  assert.equal(stripe.sessions.cs_1.status, 'expired');
  const left = await back(again.order, true);
  assert.deepEqual([left.result, left.stock.options[mencia]], ['left', 10]);
  assert.equal(await bottles('m'), 10);
});
test('somebody who pays and closes the page is still counted', async () => {
  const { order: id } = await buy({ [mencia]: 2 });
  stripe.pay('cs_1');
  await update(store, s => { s.reservas[id].hasta = Date.now() - 1; });
  assert.equal((await shop()).options[mencia], 8);
  assert.equal(await bottles('m'), 8);
});
test('bottles stay apart while Stripe or the bank has not answered', async () => {
  const { order: id } = await buy({ [mencia]: 2 });
  Object.assign(stripe.sessions.cs_1, { status: 'complete', payment_intent: { status: 'processing' } });
  assert.equal((await back(id)).result, 'waiting');
  assert.equal((await shop()).options[mencia], 8);
  await update(store, s => { s.reservas[id].hasta = Date.now() - 1; });
  stripe.down = true;
  assert.equal((await shop()).options[mencia], 8);
  stripe.down = false;
  stripe.sessions.cs_1.payment_intent.status = 'requires_payment_method';
  assert.equal((await back(id)).result, 'left');
});
test('a payment page that does not open keeps nothing apart', async () => {
  stripe.down = true;
  assert.equal((await buy({ [mencia]: 2 })).status, 502);
  assert.deepEqual((await read(store)).reservas, {});
});
test('nothing changes in the shop until the stock is connected', async () => {
  await update(store, s => { s.activo = false; });
  assert.deepEqual(await shop(), { active: false });
  const r = await buy({ [mencia]: 12 });
  assert.deepEqual([r.status, r.order], [200, undefined]);
  assert.deepEqual((await read(store)).reservas, {});
});
test('previews of the site use their own stock', async () => {
  assert.deepEqual(await (await stock(new Request('https://shop.test/api/stock'), { deploy: { context: 'deploy-preview' } })).json(), { active: false });
});
test('the stock page is closed without the password', async () => {
  assert.equal((await act('mover', { vinoId: 'm', delta: -1, tipo: 'salida' }, {})).status, 401);
  assert.equal((await act('mover', {}, { cookie: 'twh-almacen=99999999999999.abc' })).status, 401);
  assert.equal((await act('mover', {}, { cookie, origin: 'https://evil.test' })).status, 403);
  assert.equal((await almacen(new Request('https://shop.test/api/almacen?copia'), context)).status, 401);
  assert.equal((await entrar(post({ clave: 'otra' }))).status, 401);
  process.env.STOCK_PASSWORD = 'otra clave distinta';
  assert.equal((await act('mover', {})).status, 401, 'a new password signs everybody out');
  process.env.STOCK_PASSWORD = 'corta';
  assert.equal((await entrar(post({ clave: 'corta' }))).status, 503);
  process.env.STOCK_PASSWORD = CLAVE;
  assert.ok(!JSON.stringify(await shop()).includes('coste'));
});
test('a delivery to a restaurant leaves the shop at once, and cannot take bottles somebody is paying for', async () => {
  await update(store, s => { s.clientes.push({ id: 'r', nombre: 'Restaurante' }); });
  assert.equal((await act('mover', { vinoId: 'm', delta: -6, tipo: 'salida', clienteId: 'r' })).ultimos[0].cliente, 'Restaurante');
  assert.equal((await shop()).options[mencia], 4);
  await buy({ [mencia]: 3 });
  const r = await act('mover', { vinoId: 'm', delta: -2, tipo: 'salida' });
  assert.deepEqual([r.status, r.error], [409, 'Solo hay 1 botellas libres de m (3 están en un pago online en curso).']);
  assert.equal((await act('borrar', { vinoId: 'm' })).status, 409);
});
test('a recount keeps a sale made while the form was open', async () => {
  const { order: id } = await buy({ [mencia]: 2 }); stripe.pay('cs_1'); await back(id);
  await act('guardar', { antes: 10, vino: { ...wine('m', mencia, 12) } });
  assert.equal(await bottles('m'), 10);
});
test('one product of the shop belongs to one wine', async () => {
  assert.equal((await act('guardar', { antes: 0, vino: { ...wine(undefined, mencia, 1), nombre: 'Otro' } })).status, 409);
  assert.equal((await act('guardar', { antes: 0, vino: { ...wine(undefined, 'nope', 1), nombre: 'Otro' } })).status, 400);
  assert.equal((await act('guardar', { antes: 0, vino: { ...wine(undefined, '', 5), nombre: 'Otro' } })).ultimos[0].nota, 'stock inicial');
});
test('a downloaded copy can be brought back, but never over a connected shop', async () => {
  await act('mover', { vinoId: 'm', delta: 6, tipo: 'entrada' });
  const copy = await (await almacen(new Request('https://shop.test/api/almacen?copia', { headers: { cookie } }), context)).json();
  assert.equal((await act('importar', { datos: copy })).status, 409);
  await act('activar', { activo: false });
  assert.equal((await act('importar', { datos: { vinos: [] } })).status, 400);
  await act('mover', { vinoId: 'm', delta: 6, tipo: 'entrada' });
  assert.equal((await act('importar', { datos: copy })).status, 200);
  assert.equal(await bottles('m'), 16);
  assert.equal((await read(store)).movimientos.length, 1);
});

test('tasks: added, marked done with the date, kept in the history and undone', async () => {
  assert.equal((await act('tarea', { texto: '  ' })).status, 400);
  await act('tarea', { texto: 'Pedir Godello', urgencia: 1 });
  const r = await act('tarea', { texto: 'Llamar a Nido Bar', urgencia: 3 });
  assert.equal(r.tareas.length, 2);
  const id = r.tareas.find(t => t.texto === 'Llamar a Nido Bar').id;
  const done = await act('hecha', { tareaId: id, hecha: true });
  assert.ok(Date.parse(done.tareas.find(t => t.id === id).hecha));
  assert.equal((await act('hecha', { tareaId: id, hecha: false })).tareas.find(t => t.id === id).hecha, null);
  assert.equal((await act('hecha', { tareaId: 'nope', hecha: true })).status, 404);
  assert.equal((await read(store)).vinos.length, 2, 'the stock is untouched');
});

test('tasks survive importing a file that has none', async () => {
  await act('tarea', { texto: 'Recuento', urgencia: 2 });
  await act('activar', { activo: false });
  const { vinos, clientes, movimientos } = await read(store);
  const r = await act('importar', { datos: { vinos, clientes, movimientos } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.tareas.map(t => t.texto), ['Recuento']);
});
