// What the shop can sell right now. Public, so it only says how many bottles of each wine can be bought.
import { options } from '../../lib/catalogue.generated.mjs';
import { forShop } from '../../lib/stock.mjs';
import { open, sweep } from '../../lib/store.mjs';

export const shopView = state => state.activo ? { active: true, options: forShop(state, options) } : { active: false };

export default async (request, context) => {
  try {
    return Response.json(shopView(await sweep(open(context))), { headers: { 'cache-control': 'no-store', 'netlify-cdn-cache-control': 'public, max-age=20' } });
  } catch (error) {
    console.error(error.message);
    return Response.json({ error: 'No stock right now' }, { status: 502, headers: { 'cache-control': 'no-store' } });
  }
};

export const config = { path: '/api/stock' };
