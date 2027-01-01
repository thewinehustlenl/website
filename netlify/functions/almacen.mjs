// The private stock page's data. Nothing here answers without the signed cookie from almacen-entrar.mjs.
import { options } from '../../lib/catalogue.generated.mjs';
import { actions, Problem, reserved } from '../../lib/stock.mjs';
import { open, sweep, update } from '../../lib/store.mjs';
import { foreign, reply, signedIn, signOut } from '../../lib/session.mjs';

const web = Object.values(Object.fromEntries(Object.values(options).map(o => [o.product, { id: o.product, nombre: o.title }])));
const products = new Set(web.map(p => p.id));

function view(state, url) {
  const from = url.searchParams.get('desde') || '', to = url.searchParams.get('hasta') || '';
  return {
    activo: state.activo, web, clientes: state.clientes, tareas: state.tareas || [],
    vinos: [...state.vinos].sort((a, b) => a.orden - b.orden).map(v => ({ ...v, reservadas: reserved(state, v.id) })),
    ultimos: state.movimientos.slice(-25).reverse(),
    periodo: from && to ? state.movimientos.filter(m => m.fecha >= from && m.fecha < to) : [],
  };
}

export default async (request, context) => {
  if (foreign(request)) return reply(403, { error: 'No permitido.' });
  if (!signedIn(request)) return reply(401, { error: 'Escribe la contraseña.' });
  const url = new URL(request.url), store = open(context);
  try {
    if (request.method === 'GET') {
      const state = await sweep(store, { all: true });
      if (url.searchParams.has('copia')) return reply(200, { fecha: new Date().toISOString(), vinos: state.vinos, clientes: state.clientes, movimientos: state.movimientos, tareas: state.tareas || [] });
      return reply(200, view(state, url));
    }
    if (request.method !== 'POST') return reply(405, { error: 'No permitido.' });
    const body = await request.json().catch(() => null);
    if (body?.accion === 'salir') return reply(200, {}, { 'set-cookie': signOut() });
    if (!Object.hasOwn(actions, body?.accion)) throw new Problem(400, 'No he entendido ese cambio.');
    return reply(200, view(await update(store, s => actions[body.accion](s, body, { now: new Date(), products })), url));
  } catch (error) {
    if (error instanceof Problem) return reply(error.status, { error: error.message });
    console.error(error);
    return reply(502, { error: 'No se pudo guardar. Inténtalo de nuevo.' });
  }
};

export const config = { path: '/api/almacen' };
