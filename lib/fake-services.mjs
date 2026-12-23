// For the tests: a local Netlify Blobs, and a Stripe that only lives in memory.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BlobsServer } from '@netlify/blobs/server';

export async function fakeBlobs() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'twh-')), server = new BlobsServer({ directory, token: 't', logger() {} });
  const { port } = await server.start(), url = `http://localhost:${port}`;
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: url, uncachedEdgeURL: url, siteID: 'site', token: 't' })).toString('base64');
  // Netlify checks and writes in one step. The local server does not, so writes go through one at a time.
  const real = globalThis.fetch;
  let queue = Promise.resolve();
  globalThis.fetch = (input, init) => {
    if (!String(input?.url ?? input).startsWith(url) || init?.method?.toLowerCase() !== 'put') return real(input, init);
    return queue = queue.catch(() => {}).then(() => real(input, init));
  };
  return () => { globalThis.fetch = real; fs.rmSync(directory, { recursive: true, force: true }); return server.stop(); };
}

export function fakeStripe() {
  const real = globalThis.fetch, stripe = { sessions: {}, calls: [], down: false };
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input?.url ?? input);
    if (!url.startsWith('https://api.stripe.com/')) return real(input, init);
    const at = new URL(url).pathname.slice(4), body = new URLSearchParams(init.body);
    stripe.calls.push([at, body]);
    if (stripe.down) return Response.json({ error: { message: 'down' } }, { status: 500 });
    if (at === 'coupons') return Response.json({ id: 'c1' });
    if (at === 'checkout/sessions') {
      const id = `cs_${Object.keys(stripe.sessions).length + 1}`;
      stripe.sessions[id] = { id, url: `https://checkout.stripe.com/${id}`, status: 'open', payment_status: 'unpaid', livemode: true, success_url: body.get('success_url') };
      return Response.json(stripe.sessions[id]);
    }
    const [, , id, verb] = at.split('/'), session = stripe.sessions[id];
    if (!session) return Response.json({ error: { message: 'none', code: 'resource_missing' } }, { status: 404 });
    if (verb === 'expire') { if (session.status !== 'open') return Response.json({ error: { message: 'not open' } }, { status: 400 }); session.status = 'expired'; }
    return Response.json(session);
  };
  stripe.pay = id => Object.assign(stripe.sessions[id], { status: 'complete', payment_status: 'paid' });
  stripe.stop = () => { globalThis.fetch = real; };
  return stripe;
}
