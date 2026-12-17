// Wires the order rules (order.js) to the page.
import {
  PRODUCTS, SIZES, MAX_QTY, MESSAGE_MAX, clampQty, orderLines, orderTotal, bottleCount,
  validate, buildMessage, whatsappUrl,
} from './order.js';
import { ART } from './art.js';

const DETAILS = {
  'double-chocolate': {
    ground: '#3F1D4A',
    pour: '#A47C62',
    about: 'Velvety, with a double dose of rich chocolate.',
    ingredients: 'Fresh cream, sweetened condensed milk, chocolate sauce, coffee, vanilla, Irish whiskey.',
  },
  speculoos: {
    ground: '#84431A',
    pour: '#DDB988',
    about: 'Caramelised biscuit, spiced and smooth.',
    ingredients: 'Fresh cream, sweetened condensed milk, speculoos spread, coffee, vanilla, Irish whiskey.',
  },
  classic: {
    ground: '#7E1A1C',
    pour: '#EBD6B6',
    about: 'Fresh cream with a touch of coffee and vanilla.',
    ingredients: 'Fresh cream, sweetened condensed milk, coffee, vanilla, Irish whiskey.',
  },
};

const $ = (id) => document.getElementById(id);
const cart = {};

// ---------- the three flavour panels ----------

function sizeTile(product, size) {
  const key = `${product.id}-${size.id}`;
  const what = `${product.name} ${size.label}`;
  return `
    <li class="size">
      <p class="size-name">${size.label}</p>
      <p class="size-price">$${size.price}</p>
      <div class="stepper" role="group" aria-label="${what}">
        <button type="button" class="step step-minus" data-key="${key}" data-delta="-1" aria-label="Remove one ${what}" hidden>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
        <output class="qty" id="qty-${key}" aria-live="polite" aria-label="${what} in your order" hidden>0</output>
        <button type="button" class="step step-plus" data-key="${key}" data-delta="1" aria-label="Add one ${what}">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10M8 3v10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          <span class="step-word">Add</span>
        </button>
      </div>
    </li>`;
}

// The label's lower edge runs like a pour: the ground colour, with the liqueur behind it.
const POUR = {
  back: 'M0 0H360V18C338 18 334 34 318 34S300 22 282 22S262 50 246 50S230 26 208 26S176 32 158 32S134 24 116 24S98 42 82 42S62 22 42 22S16 28 0 26Z',
  front: 'M0 0H360V10C336 10 332 22 316 22S298 12 280 12S260 36 246 36S230 14 206 14S178 20 158 20S132 13 114 13S98 28 82 28S64 12 42 12S16 16 0 15Z',
};

$('flavours').innerHTML = PRODUCTS.map((product) => {
  const d = DETAILS[product.id];
  return `
    <article class="flavour" id="flavour-${product.id}" style="--ground:${d.ground};--pour:${d.pour}">
      <div class="flavour-head">
        <svg class="flavour-art" viewBox="0 0 120 90" aria-hidden="true">${ART[product.id]}</svg>
        <h3>${product.name}</h3>
        <p>${d.about}</p>
      </div>
      <svg class="pour" viewBox="0 0 360 52" preserveAspectRatio="none" aria-hidden="true">
        <path class="pour-back" d="${POUR.back}"/><path class="pour-front" d="${POUR.front}"/>
      </svg>
      <div class="flavour-body">
        <ul class="sizes">${SIZES.map((size) => sizeTile(product, size)).join('')}</ul>
        <details>
          <summary>Ingredients</summary>
          <p>${d.ingredients} Contains milk and alcohol.</p>
        </details>
      </div>
    </article>`;
}).join('');

// ---------- keeping the page in step with the order ----------

const plural = (n) => `${n} ${n === 1 ? 'bottle' : 'bottles'}`;

function setQty(key, qty) {
  cart[key] = clampQty(qty);
  const out = $(`qty-${key}`);
  if (out && out.textContent !== String(cart[key])) {
    out.textContent = cart[key];
    out.classList.remove('tick');
    void out.offsetWidth; // restart the little tick
    out.classList.add('tick');
  }
  render();
}

function render() {
  for (const product of PRODUCTS) {
    for (const size of SIZES) {
      const key = `${product.id}-${size.id}`;
      const qty = clampQty(cart[key]);
      const stepper = $(`qty-${key}`).parentElement;
      const minus = stepper.querySelector('.step-minus');
      const plus = stepper.querySelector('.step-plus');
      if (qty === 0 && document.activeElement === minus) plus.focus(); // minus is about to disappear
      minus.hidden = qty === 0;
      $(`qty-${key}`).hidden = qty === 0;
      plus.disabled = qty >= MAX_QTY;
      stepper.closest('.size').classList.toggle('is-chosen', qty > 0);
    }
  }

  const lines = orderLines(cart);
  const total = orderTotal(cart);
  const count = bottleCount(cart);
  const hasBottles = count > 0;

  $('order-empty').hidden = hasBottles;
  $('order-lines').hidden = !hasBottles;
  $('order-total-row').hidden = !hasBottles;
  $('order-lines').innerHTML = lines.map((l) => `
    <li style="--ground:${DETAILS[l.key.slice(0, l.key.lastIndexOf('-'))].ground}">
      <span class="line-what"><span class="line-qty">${l.qty} ×</span> ${l.name} <span class="line-size">${l.size}</span></span>
      <span class="line-price">$${l.subtotal}</span>
      <button type="button" class="line-remove" data-remove="${l.key}" aria-label="Remove ${l.name} ${l.size} from your order">Remove</button>
    </li>`).join('');
  $('order-total').textContent = `$${total}`;
  if (hasBottles) showError('cart-error', '');

  $('bar-count').textContent = plural(count);
  $('bar-total').textContent = `$${total}`;
  updateBar();
  $('sent').hidden = true;
  $('send-help').hidden = false;
}

document.addEventListener('click', (event) => {
  const step = event.target.closest('.step');
  if (step) setQty(step.dataset.key, clampQty(cart[step.dataset.key]) + Number(step.dataset.delta));
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    setQty(remove.dataset.remove, 0);
    $('order-title').focus();
  }
});

// ---------- the bar at the bottom ----------

let orderInView = false;
function updateBar() {
  const show = bottleCount(cart) > 0 && !orderInView;
  $('bar').classList.toggle('is-shown', show);
  $('bar').inert = !show;
  document.body.classList.toggle('has-bar', show);
}
new IntersectionObserver(([entry]) => {
  orderInView = entry.isIntersecting;
  updateBar();
}, { threshold: 0.15 }).observe($('order'));

// ---------- the form ----------

const form = $('order-form');
const message = $('message');

function showError(id, text) {
  const el = $(id);
  el.textContent = text || '';
  el.hidden = !text;
}

function fieldError(inputId, text) {
  showError(`${inputId}-error`, text);
  $(inputId).setAttribute('aria-invalid', text ? 'true' : 'false');
}

message.addEventListener('input', () => {
  $('message-count').textContent = MESSAGE_MAX - message.value.length;
});
$('first-name').addEventListener('input', () => fieldError('first-name', ''));
$('last-name').addEventListener('input', () => fieldError('last-name', ''));
$('location').addEventListener('input', () => fieldError('location', ''));

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const order = {
    cart,
    firstName: $('first-name').value,
    lastName: $('last-name').value,
    location: $('location').value,
    message: message.value,
  };
  const errors = validate(order);
  showError('cart-error', errors.cart);
  fieldError('first-name', errors.firstName);
  fieldError('last-name', errors.lastName);
  fieldError('location', errors.location);

  if (errors.cart) return $('order-empty').querySelector('a').focus();
  if (errors.firstName) return $('first-name').focus();
  if (errors.lastName) return $('last-name').focus();
  if (errors.location) return $('location').focus();

  const url = whatsappUrl(buildMessage(order));
  $('sent-link').href = url;
  $('sent').hidden = false;
  $('send-help').hidden = true;
  const opened = window.open(url, '_blank');
  if (opened) opened.opener = null;
  else window.location.href = url;
});

$('bottles-title').tabIndex = -1;
$('order-title').tabIndex = -1;
render();
