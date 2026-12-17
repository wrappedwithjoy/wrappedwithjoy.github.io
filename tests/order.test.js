import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS, SIZES, MAX_QTY, clampQty, orderLines, orderTotal, bottleCount,
  validate, buildMessage, whatsappUrl,
} from '../order.js';

test('three flavours, two sizes, agreed prices', () => {
  assert.deepEqual(PRODUCTS.map(p => p.name), ['Double Chocolate', 'Speculoos', 'Classic']);
  assert.deepEqual(SIZES.map(s => [s.label, s.price]), [['500 ml', 17], ['1 L', 34]]);
  assert.equal(MAX_QTY, 20);
});

test('clampQty keeps quantities whole and between 0 and 20', () => {
  assert.equal(clampQty(3), 3);
  assert.equal(clampQty('4'), 4);
  assert.equal(clampQty(-2), 0);
  assert.equal(clampQty(999), 20);
  assert.equal(clampQty(2.9), 2);
  assert.equal(clampQty('abc'), 0);
  assert.equal(clampQty(''), 0);
  assert.equal(clampQty(undefined), 0);
});

test('lines follow the menu order and skip empty bottles', () => {
  const cart = { 'classic-1000': 1, 'speculoos-500': 2, 'double-chocolate-500': 0 };
  assert.deepEqual(orderLines(cart), [
    { key: 'speculoos-500', name: 'Speculoos', size: '500 ml', qty: 2, subtotal: 34 },
    { key: 'classic-1000', name: 'Classic', size: '1 L', qty: 1, subtotal: 34 },
  ]);
  assert.equal(orderTotal(cart), 68);
  assert.equal(bottleCount(cart), 3);
});

test('unknown keys and bad quantities are ignored', () => {
  const cart = { 'mystery-500': 4, 'classic-500': 'x', 'speculoos-1000': 50 };
  assert.deepEqual(orderLines(cart).map(l => [l.key, l.qty]), [['speculoos-1000', 20]]);
  assert.equal(orderTotal(cart), 680);
  assert.equal(orderTotal({}), 0);
  assert.equal(bottleCount({}), 0);
});

test('validate asks for a bottle and both names', () => {
  assert.deepEqual(validate({ cart: {}, firstName: '', lastName: '  ', location: ' ' }), {
    cart: 'Add at least one bottle.',
    firstName: 'Enter your first name.',
    lastName: 'Enter your last name.',
    location: 'Enter your town or area.',
  });
  assert.deepEqual(validate({ cart: { 'classic-500': 1 }, firstName: 'Maya', lastName: 'Haddad', location: 'Jounieh' }), {});
});

test('message is written the agreed way', () => {
  const msg = buildMessage({
    cart: { 'speculoos-500': 2, 'classic-1000': 1 },
    firstName: ' Maya ', lastName: 'Haddad', location: ' Jounieh,\n near the port ', message: "  It's a gift  ",
  });
  assert.equal(msg, [
    "Hello Wrapped With Joy! I'd like to order:",
    '• 2 × Speculoos 500 ml ($34)',
    '• 1 × Classic 1 L ($34)',
    'Total: $68',
    'Name: Maya Haddad',
    'Location: Jounieh, near the port',
    "Message: It's a gift",
  ].join('\n'));
});

test('no message line when it is empty; long messages are cut at 500', () => {
  const base = { cart: { 'classic-500': 1 }, firstName: 'A', lastName: 'B', location: 'C' };
  assert.ok(!buildMessage({ ...base, message: '   ' }).includes('Message:'));
  assert.ok(!buildMessage(base).includes('Message:'));
  const long = buildMessage({ ...base, message: 'x'.repeat(700) });
  assert.equal(long.split('Message: ')[1].length, 500);
});

test('WhatsApp link carries Arabic, emoji, symbols and line breaks intact', () => {
  const msg = buildMessage({
    cart: { 'double-chocolate-500': 1 },
    firstName: 'مايا', lastName: "O'Neil & Co #1 +2",
    location: 'الأشرفية، بيروت',
    message: 'Line one\nLine two 🎁',
  });
  const url = whatsappUrl(msg);
  assert.ok(url.startsWith('https://wa.me/96170521978?text='));
  const query = url.split('?text=')[1];
  assert.ok(!/[\s&#+]/.test(query), 'query must be fully encoded');
  assert.equal(decodeURIComponent(query), msg);
});
