// The order rules: what is on sale, what it costs, and how an order is written.
// No page code in here, so it can be tested on its own (npm test).

export const WHATSAPP_NUMBER = '96170521978';
export const MAX_QTY = 20;
export const NOTE_MAX = 300;

export const PRODUCTS = [
  { id: 'double-chocolate', name: 'Double Chocolate' },
  { id: 'speculoos', name: 'Speculoos' },
  { id: 'classic', name: 'Classic' },
];

export const SIZES = [
  { id: '500', label: '500 ml', price: 17 },
  { id: '1000', label: '1 L', price: 34 },
];

export function clampQty(value) {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_QTY);
}

export function orderLines(cart = {}) {
  const lines = [];
  for (const product of PRODUCTS) {
    for (const size of SIZES) {
      const key = `${product.id}-${size.id}`;
      const qty = clampQty(cart[key]);
      if (qty > 0) {
        lines.push({ key, name: product.name, size: size.label, qty, subtotal: qty * size.price });
      }
    }
  }
  return lines;
}

export const orderTotal = (cart) => orderLines(cart).reduce((sum, l) => sum + l.subtotal, 0);
export const bottleCount = (cart) => orderLines(cart).reduce((sum, l) => sum + l.qty, 0);

const clean = (text) => String(text ?? '').trim();

export function validate({ cart, firstName, lastName }) {
  const errors = {};
  if (bottleCount(cart) === 0) errors.cart = 'Add at least one bottle.';
  if (!clean(firstName)) errors.firstName = 'Enter your first name.';
  if (!clean(lastName)) errors.lastName = 'Enter your last name.';
  return errors;
}

export function buildMessage({ cart, firstName, lastName, note }) {
  const rows = ["Hello Wrapped With Joy! I'd like to order:"];
  for (const l of orderLines(cart)) rows.push(`• ${l.qty} × ${l.name} ${l.size} ($${l.subtotal})`);
  rows.push(`Total: $${orderTotal(cart)}`);
  rows.push(`Name: ${clean(firstName)} ${clean(lastName)}`);
  const noteText = clean(note).slice(0, NOTE_MAX);
  if (noteText) rows.push(`Note: ${noteText}`);
  return rows.join('\n');
}

export const whatsappUrl = (message) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
