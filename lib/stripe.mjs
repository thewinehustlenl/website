function flatten(value, prefix = '', out = new URLSearchParams()) {
  for (const [key, v] of Object.entries(value)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (v !== null && typeof v === 'object') flatten(v, name, out);
    else if (v !== undefined) out.append(name, String(v));
  }
  return out;
}

/** params: null reads, an object writes. */
export async function stripe(path, params, key) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${key}`, 'stripe-version': '2026-12-16.endive' },
    ...(params && { body: flatten(params) }),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(`Stripe ${path}: ${data.error?.message || response.status}`), { code: data.error?.code });
  return data;
}
