// Called by the shop when a customer is back from Stripe, paid or not. It never trusts the browser: it asks Stripe what happened.
import { open, read, settle } from '../../lib/store.mjs';
import { foreign, reply } from '../../lib/session.mjs';
import { shopView } from './stock.mjs';

export default async (request, context) => {
  if (request.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  if (foreign(request)) return reply(403, { error: 'Not allowed' });
  const { id, leave } = await request.json().catch(() => ({})) || {};
  if (!/^[0-9a-f-]{36}$/.test(id)) return reply(400, { error: 'Unknown order' });
  try {
    const store = open(context), result = await settle(store, id, { leave: leave === true });
    return reply(200, { result, stock: shopView(await read(store)) });
  } catch (error) {
    console.error(error.message);
    return reply(502, { error: 'Please try again in a moment.' });
  }
};

export const config = { path: '/api/order' };
