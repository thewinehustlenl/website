// The rules of the shared stock, without any storage or network: the stock page, the shop and the tests all use these.
// state = { activo, vinos: [...], clientes: [...], movimientos: [...], reservas: { id: { items: { vinoId: bottles }, sesion, hasta } }, tareas: [...] }
// A task is { id, texto, urgencia: 3 urgent, 2 normal, 1 when possible, creada, hecha: date or null }. Done tasks stay as the history.
// A wine's `web` is the handle of the product it is sold as. Bottles in an open payment stay in `botellas` but cannot be sold again.
import { MAX_PER_WINE } from './pricing.mjs';

export class Problem extends Error { constructor(status, message) { super(message); this.status = status; } }
export const WEB_CLIENT = { id: 'web', nombre: 'Tienda online' };
export const empty = () => ({ activo: false, vinos: [], clientes: [{ ...WEB_CLIENT }], movimientos: [], reservas: {}, tareas: [] });

const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const whole = (v, min = 0) => Math.min(1e6, Math.max(min, Math.floor(Number(v)) || 0));
const money = v => v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Math.max(0, Number(v));

export const reserved = (state, vinoId) => Object.values(state.reservas).reduce((n, r) => n + (Object.hasOwn(r.items, vinoId) ? r.items[vinoId] : 0), 0);
export const free = (state, vino) => Math.max(0, vino.botellas - reserved(state, vino.id));
const find = (state, id) => state.vinos.find(v => v.id === id) || (() => { throw new Problem(404, 'Ese vino ya no está en la lista.'); })();

/** What the shop can sell now: { optionId: quantity }. A product without a linked wine cannot be sold. */
export function forShop(state, options) {
  const byProduct = new Map(state.vinos.filter(v => v.web).map(v => [v.web, free(state, v)]));
  return Object.fromEntries(Object.entries(options).map(([id, o]) => [id, Math.min(MAX_PER_WINE, Math.floor((byProduct.get(o.product) ?? 0) / o.units))]));
}

function record(state, vino, delta, tipo, extra, now) {
  state.movimientos.push({ id: crypto.randomUUID(), vinoId: vino.id, vino: vino.nombre, bodega: vino.bodega, delta, porCaja: vino.porCaja,
    tipo, nota: '', origen: 'manual', coste: vino.coste, fecha: now.toISOString(), ...extra });
}

// ---- Online orders ----
/** lines: from priceCart. Throws when there are not enough bottles, also when two formats share the same wine. */
export function reserve(state, id, lines, options, until) {
  const items = {};
  for (const l of lines) {
    const vino = state.vinos.find(v => v.web === options[l.id].product);
    if (!vino) throw new Problem(409, 'stock');
    items[vino.id] = (items[vino.id] || 0) + l.quantity * options[l.id].units;
    if (items[vino.id] > free(state, vino)) throw new Problem(409, 'stock');
  }
  state.reservas[id] = { items, sesion: null, hasta: until };
}
export function sell(state, id, { test = false } = {}, now = new Date()) {
  const order = state.reservas[id];
  if (!order) return;
  delete state.reservas[id];
  for (const [vinoId, n] of Object.entries(order.items)) {
    const vino = state.vinos.find(v => v.id === vinoId);
    if (!vino) continue;
    vino.botellas = Math.max(0, vino.botellas - n);
    record(state, vino, -n, 'salida', { origen: 'web', clienteId: WEB_CLIENT.id, cliente: WEB_CLIENT.nombre, nota: `${test ? 'PRUEBA, ' : ''}pedido ${id.slice(0, 8)}` }, now);
  }
}

// ---- The stock page ----
const cleanWine = v => ({
  nombre: str(v.nombre), bodega: str(v.bodega), zona: str(v.zona), denominacion: str(v.denominacion), formato: str(v.formato, 40) || '75 cl',
  porCaja: whole(v.porCaja ?? 6, 1), coste: money(v.coste), compra: money(v.compra), tarifa: money(v.tarifa), venta: money(v.venta),
  alerta: v.alerta === true, minCajas: whole(v.minCajas ?? 5), web: str(v.web) || null,
});
function checkLink(state, web, self, products) {
  if (!web) return;
  if (!products.has(web)) throw new Problem(400, 'Ese vino no existe en la web.');
  const other = state.vinos.find(v => v.web === web && v.id !== self);
  if (other) throw new Problem(409, `Ese vino de la web ya está unido a ${other.nombre} (${other.bodega}).`);
}

export const actions = {
  mover(state, { vinoId, delta, tipo, nota, clienteId }, { now }) {
    const vino = find(state, vinoId), n = Math.trunc(Number(delta)) || 0;
    if (!n || Math.abs(n) > 1e6 || (n > 0) !== (tipo === 'entrada') || !['entrada', 'salida'].includes(tipo)) throw new Problem(400, 'Pon cajas o botellas.');
    const left = free(state, vino), held = vino.botellas - left;
    if (-n > left) throw new Problem(409, `Solo hay ${left} botellas libres de ${vino.nombre}${held ? ` (${held} están en un pago online en curso)` : ''}.`);
    const cliente = tipo === 'salida' && state.clientes.find(c => c.id === clienteId);
    vino.botellas += n;
    record(state, vino, n, tipo, { nota: str(nota, 300), ...(cliente && { clienteId: cliente.id, cliente: cliente.nombre }) }, now);
  },
  alerta(state, { vinoId, alerta }) { find(state, vinoId).alerta = alerta === true; },
  // `antes` is the count the person saw: only the difference is applied, so an online sale made meanwhile is not lost.
  guardar(state, { vino: input, antes, nota }, { now, products }) {
    const data = cleanWine(input || {}), count = whole(input?.botellas);
    if (!data.nombre || !data.bodega) throw new Problem(400, 'Pon el nombre del vino y la bodega.');
    let vino = input.id ? find(state, input.id) : null;
    checkLink(state, data.web, vino?.id, products);
    if (vino) {
      const { zona, tarifa, venta } = vino; // not in the form
      Object.assign(vino, data, { zona, tarifa, venta });
      const delta = Math.max(count - whole(antes), -vino.botellas);
      if (delta) { vino.botellas += delta; record(state, vino, delta, 'ajuste', { nota: str(nota, 300) }, now); }
    } else {
      const same = state.vinos.filter(v => v.bodega === data.bodega), last = list => Math.max(0, ...list.map(v => v.orden));
      vino = { id: crypto.randomUUID(), ...data, zona: same[0]?.zona || '', botellas: count, orden: same.length ? last(same) + 1 : last(state.vinos) + 10 };
      state.vinos.push(vino);
      if (count) record(state, vino, count, 'ajuste', { nota: str(nota, 300) || 'stock inicial' }, now);
    }
  },
  borrar(state, { vinoId }) {
    if (reserved(state, vinoId)) throw new Problem(409, 'Hay un pago online en curso con este vino. Prueba dentro de media hora.');
    state.vinos = state.vinos.filter(v => v.id !== vinoId);
  },
  cliente(state, { nombre }) {
    const name = str(nombre, 100), plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    if (!name) throw new Problem(400, 'Pon el nombre del cliente.');
    if (state.clientes.some(c => plain(c.nombre) === plain(name))) throw new Problem(409, 'Ese cliente ya existe.');
    state.clientes.push({ id: crypto.randomUUID(), nombre: name });
  },
  tarea(state, { texto, urgencia }, { now }) {
    const text = str(texto, 300);
    if (!text) throw new Problem(400, 'Escribe la tarea.');
    (state.tareas ||= []).push({ id: crypto.randomUUID(), texto: text, urgencia: [1, 2, 3].includes(urgencia) ? urgencia : 2, creada: now.toISOString(), hecha: null });
  },
  hecha(state, { tareaId, hecha }, { now }) {
    const task = (state.tareas || []).find(t => t.id === tareaId);
    if (!task) throw new Problem(404, 'Esa tarea ya no está en la lista.');
    task.hecha = hecha === true ? now.toISOString() : null;
  },
  activar(state, { activo }) {
    if (activo && !state.vinos.length) throw new Problem(400, 'Primero trae los datos de tu app.');
    state.activo = activo === true;
  },
  /** Replaces everything with a file: the one made by scripts/traspaso.mjs, or a copy downloaded from the page. */
  importar(state, { datos }, { products }) {
    if (state.activo) throw new Problem(409, 'Desconecta primero la tienda.');
    if (Object.keys(state.reservas).length) throw new Problem(409, 'Hay un pago online en curso. Prueba dentro de media hora.');
    if (![datos?.vinos, datos?.clientes, datos?.movimientos].every(Array.isArray) || !datos.vinos.length) throw new Problem(400, 'Ese archivo no es una copia del stock.');
    const next = empty(), ids = new Set();
    for (const [i, v] of datos.vinos.entries()) {
      const id = str(v.id), vino = { id, ...cleanWine(v), botellas: whole(v.botellas), orden: Number(v.orden) || i };
      if (!id || ids.has(id) || !vino.nombre || !vino.bodega) throw new Problem(400, `El vino número ${i + 1} del archivo no es válido.`);
      checkLink(next, vino.web, id, products);
      ids.add(id); next.vinos.push(vino);
    }
    for (const c of datos.clientes) if (str(c.id) && str(c.nombre) && !next.clientes.some(x => x.id === c.id)) next.clientes.push({ id: str(c.id), nombre: str(c.nombre, 100) });
    for (const m of datos.movimientos) {
      if (Number.isNaN(Date.parse(m.fecha)) || !Number.isFinite(m.delta)) throw new Problem(400, 'El archivo tiene un movimiento sin fecha o sin cantidad.');
      next.movimientos.push({ id: str(m.id) || crypto.randomUUID(), vinoId: str(m.vinoId), vino: str(m.vino), bodega: str(m.bodega), delta: Math.trunc(m.delta), porCaja: whole(m.porCaja ?? 6, 1),
        tipo: str(m.tipo, 20), nota: str(m.nota, 300), origen: str(m.origen, 20), coste: money(m.coste), fecha: new Date(m.fecha).toISOString(), ...(m.cliente && { clienteId: str(m.clienteId), cliente: str(m.cliente, 100) }) });
    }
    next.movimientos.sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    // Tasks come from the file only if it has them, so an older copy never wipes the list.
    next.tareas = Array.isArray(datos.tareas) ? datos.tareas.filter(t => str(t.texto) && !Number.isNaN(Date.parse(t.creada))).map(t => ({ id: str(t.id) || crypto.randomUUID(), texto: str(t.texto, 300),
      urgencia: [1, 2, 3].includes(t.urgencia) ? t.urgencia : 2, creada: new Date(t.creada).toISOString(), hecha: t.hecha && !Number.isNaN(Date.parse(t.hecha)) ? new Date(t.hecha).toISOString() : null })) : state.tareas || [];
    Object.assign(state, next);
  },
};
