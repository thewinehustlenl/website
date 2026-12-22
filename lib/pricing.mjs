// Prices, stock limits and shipping. Used by the browser cart AND by the payment function,
// so what the customer sees is what Stripe charges. All amounts are in euro cents.
export const SHIPPING = 495;
export const FREE_SHIPPING_FROM = 7500;
export const MAX_PER_WINE = 60;

// €9 off once per order when it holds 6 or more Américo Verdejo sobre Lías.
export const OFFERS = [
  { id: 'americo-verdejo-sobre-lias-bodegas-diez-gomez', min: 6, off: 900, label: 'Verdejo on the lees, 6 bottles' },
];

export const limitOf = option =>
  option.price <= 0 ? 0 : Math.min(option.stock ?? MAX_PER_WINE, MAX_PER_WINE);

/** cart: {optionId: quantity}; options: {optionId: {name, price, stock}} */
export function priceCart(cart, options) {
  const lines = [];
  for (const [id, raw] of Object.entries(cart || {})) {
    if (!Object.hasOwn(options, id)) continue;
    const option = options[id];
    const quantity = Math.min(Math.floor(Number(raw)) || 0, limitOf(option));
    if (quantity > 0) lines.push({ id, quantity, ...option, total: quantity * option.price });
  }
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const offers = OFFERS.filter(o => lines.some(l => l.id === o.id && l.quantity >= o.min));
  const discount = offers.reduce((sum, o) => sum + o.off, 0);
  const shipping = !lines.length || subtotal - discount >= FREE_SHIPPING_FROM ? 0 : SHIPPING;
  return { lines, subtotal, offers, discount, shipping, total: subtotal - discount + shipping };
}
