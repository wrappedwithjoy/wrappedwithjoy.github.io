// Wires the order rules (order.js) to the page.
import {
  PRODUCTS, SIZES, MAX_QTY, NOTE_MAX, clampQty, orderLines, orderTotal, bottleCount,
  validate, buildMessage, whatsappUrl,
} from './order.js';

const DETAILS = {
  'double-chocolate': {
    ground: '#3F1D4A',
    about: 'Fresh cream and Irish whiskey with a double dose of rich chocolate.',
    ingredients: 'Fresh cream, sweetened condensed milk, chocolate sauce, coffee, vanilla, Irish whiskey.',
  },
  speculoos: {
    ground: '#84431A',
    about: 'Fresh cream and Irish whiskey with smooth speculoos spread.',
    ingredients: 'Fresh cream, sweetened condensed milk, speculoos spread, coffee, vanilla, Irish whiskey.',
  },
  classic: {
    ground: '#7E1A1C',
    about: 'Fresh cream and Irish whiskey with a touch of coffee and vanilla.',
    ingredients: 'Fresh cream, sweetened condensed milk, coffee, vanilla, Irish whiskey.',
  },
};

const $ = (id) => document.getElementById(id);
const cart = {};

// ---------- the three flavour panels ----------

function sizeRow(product, size) {
  const key = `${product.id}-${size.id}`;
  const what = `${product.name} ${size.label}`;
  return `
    <li class="size">
      <p class="size-name">${size.label} <span class="size-price">$${size.price}</span></p>
      <div class="stepper" role="group" aria-label="${what}">
        <button type="button" class="step step-minus" data-key="${key}" data-delta="-1" aria-label="Remove one ${what}" disabled>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
        <output class="qty" id="qty-${key}" aria-live="polite" aria-label="${what} in your order">0</output>
        <button type="button" class="step step-plus" data-key="${key}" data-delta="1" aria-label="Add one ${what}">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10M8 3v10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </div>
    </li>`;
}

$('flavours').innerHTML = PRODUCTS.map((product) => {
  const d = DETAILS[product.id];
  return `
    <article class="flavour" id="flavour-${product.id}" style="--ground:${d.ground}">
      <div class="flavour-head">
        <span class="scroll" aria-hidden="true"></span>
        <h3>${product.name}</h3>
        <p>${d.about}</p>
      </div>
      <ul class="sizes">${SIZES.map((size) => sizeRow(product, size)).join('')}</ul>
      <details>
        <summary><span>Ingredients</span></summary>
        <p>${d.ingredients} Contains milk and alcohol.</p>
      </details>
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
    let chosen = false;
    for (const size of SIZES) {
      const key = `${product.id}-${size.id}`;
      const qty = clampQty(cart[key]);
      chosen ||= qty > 0;
      const stepper = $(`qty-${key}`).parentElement;
      stepper.querySelector('.step-minus').disabled = qty === 0;
      stepper.querySelector('.step-plus').disabled = qty >= MAX_QTY;
      stepper.closest('.size').classList.toggle('is-chosen', qty > 0);
    }
    $(`flavour-${product.id}`).classList.toggle('is-chosen', chosen);
  }

  const lines = orderLines(cart);
  const total = orderTotal(cart);
  const count = bottleCount(cart);
  const hasBottles = count > 0;

  $('order-empty').hidden = hasBottles;
  $('order-lines').hidden = !hasBottles;
  $('order-total-row').hidden = !hasBottles;
  $('order-lines').innerHTML = lines.map((l) => `
    <li>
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
const note = $('note');

function showError(id, text) {
  const el = $(id);
  el.textContent = text || '';
  el.hidden = !text;
}

function fieldError(inputId, text) {
  showError(`${inputId}-error`, text);
  $(inputId).setAttribute('aria-invalid', text ? 'true' : 'false');
}

note.addEventListener('input', () => {
  $('note-count').textContent = NOTE_MAX - note.value.length;
});
$('first-name').addEventListener('input', () => fieldError('first-name', ''));
$('last-name').addEventListener('input', () => fieldError('last-name', ''));

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const order = {
    cart,
    firstName: $('first-name').value,
    lastName: $('last-name').value,
    note: note.value,
  };
  const errors = validate(order);
  showError('cart-error', errors.cart);
  fieldError('first-name', errors.firstName);
  fieldError('last-name', errors.lastName);

  if (errors.cart) return $('order-empty').querySelector('a').focus();
  if (errors.firstName) return $('first-name').focus();
  if (errors.lastName) return $('last-name').focus();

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
