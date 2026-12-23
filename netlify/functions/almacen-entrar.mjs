// Checks the password of the stock page. On its own so that Netlify can limit how often somebody tries.
import { foreign, isPassword, password, reply, signIn } from '../../lib/session.mjs';

export default async request => {
  if (request.method !== 'POST') return reply(405, { error: 'No permitido.' });
  if (foreign(request)) return reply(403, { error: 'No permitido.' });
  if (!password()) return reply(503, { error: 'Falta poner la contraseña en Netlify (STOCK_PASSWORD, de 12 letras o más).' });
  const { clave } = await request.json().catch(() => ({})) || {};
  if (!isPassword(clave)) return reply(401, { error: 'Esa no es la contraseña.' });
  return reply(200, {}, { 'set-cookie': signIn() });
};

export const config = { path: '/api/almacen/entrar', rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
