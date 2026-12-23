// Signing in to the stock page: one password (STOCK_PASSWORD in Netlify) and a signed cookie. A new password signs everybody out.
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';

const NAME = 'twh-almacen', DAYS = 30;
const keys = new Map();
const keyOf = password => { if (!keys.has(password)) keys.set(password, scryptSync(password, 'twh-almacen', 32)); return keys.get(password); };
const sign = (value, password) => createHmac('sha256', keyOf(password)).update(value).digest('base64url');
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** null until a password of at least 12 characters is set: a short one could be guessed. */
export const password = () => (process.env.STOCK_PASSWORD || '').length >= 12 ? process.env.STOCK_PASSWORD : null;
export const isPassword = given => { const real = password(); return Boolean(real) && typeof given === 'string' && given.length < 500 && same(sign(given, real), sign(real, real)); };
const cookie = (value, age) => `${NAME}=${value}; Path=/api/almacen; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
export const signIn = () => { const until = String(Date.now() + DAYS * 864e5); return cookie(`${until}.${sign(until, password())}`, DAYS * 86400); };
export const signOut = () => cookie('', 0);
export function signedIn(request) {
  const real = password(), found = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${NAME}=(\\d+)\\.([\\w-]+)`));
  return Boolean(real && found) && Number(found[1]) > Date.now() && same(found[2], sign(found[1], real));
}
export const reply = (status, body, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
export const foreign = request => { const from = request.headers.get('origin'); return Boolean(from) && from !== new URL(request.url).origin; };
