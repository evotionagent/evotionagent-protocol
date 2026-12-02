import { ICONS, X_MARK, GITHUB_MARK } from './icons.js';
import { REGISTER } from './registry.js';
import { gateContract, gateUrl, hrefFor, handleFrom } from './gate.js';

const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const isReduced = () => mq.matches;

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => { if (ICONS[el.dataset.icon]) el.innerHTML = ICONS[el.dataset.icon]; });
}

let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
}

export async function copyText(text, btn, label = 'Copied') {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;opacity:0'; document.body.append(ta); ta.select();
    try { document.execCommand('copy'); } finally { ta.remove(); }
  }
  toast(label);
  if (btn) {
    const prev = btn.innerHTML; btn.classList.add('done');
    if (btn.classList.contains('ca-copy')) btn.innerHTML = ICONS.check + '<span class="t">Copied</span>';
    else btn.innerHTML = ICONS.check;
    setTimeout(() => { btn.classList.remove('done'); btn.innerHTML = prev; }, 1400);
  }
}

// ---- contract slot: both gate branches live from day one
export function renderContractSlot() {
  const slot = document.getElementById('ca-slot');
  const rec = REGISTER.contract;
  const state = gateContract(rec);
  if (state === 'stated') {
    slot.innerHTML = `<div class="ca"><span class="ca-label">CA</span>
      <button class="ca-value" type="button" aria-label="Copy contract address ${rec.value}" data-ca>${rec.value}</button>
      <button class="ca-copy" type="button" aria-label="Copy contract address" data-ca>${ICONS.copy}<span class="t">Copy</span></button></div>`;
    slot.querySelectorAll('[data-ca]').forEach((b) => b.addEventListener('click', () => copyText(rec.value, slot.querySelector('.ca-copy'))));
  } else {
    const msg = state === 'unconfirmed' ? 'Contract address awaiting confirmation' : 'Contract address not announced yet';
    slot.innerHTML = `<div class="ca"><span class="ca-label">CA</span><span class="ca-value empty" data-state="${state}">${msg}</span>
      <button class="ca-copy" type="button" disabled aria-disabled="true" aria-label="Copy unavailable until the address is announced" style="opacity:.35;cursor:not-allowed">${ICONS.copy}<span class="t">Copy</span></button></div>`;
  }
}

// ---- social: icon only, always rendered, inert without a stated URL
export function renderSocial() {
  const el = document.getElementById('social');
  const defs = [['x', 'X', X_MARK], ['github', 'GitHub', GITHUB_MARK]];
  el.innerHTML = defs.map(([key, name, svg]) => {
    const rec = REGISTER.social[key];
    const href = hrefFor(rec);
    if (href) {
      const handle = handleFrom(rec);
      return `<a class="social-btn" href="${href}" target="_blank" rel="noopener noreferrer" aria-label="${name}${handle ? ' ' + handle : ''}" title="${name}${handle ? ' ' + handle : ''}">${svg}</a>`;
    }
    const why = gateUrl(rec) === 'unconfirmed' ? 'link awaiting confirmation' : 'link not published yet';
    return `<span class="social-btn is-inert" role="img" aria-disabled="true" aria-label="${name}, ${why}" title="${name}: ${why}">${svg}</span>`;
  }).join('');
}

// ---- chain facts from the register
export function renderNetwork() {
  const c = REGISTER.chain;
  const grid = document.getElementById('net-grid');
  if (c.state !== 'stated') { grid.innerHTML = ''; return; }
  const rows = [
    ['Network', c.name], ['Chain ID', String(c.chainId), true], ['Chain ID (hex)', c.chainIdHex, true],
    ['Native currency', c.currency], ['RPC endpoint', c.rpc, true], ['Explorer', c.explorer, false, c.explorer],
  ];
  grid.innerHTML = rows.map(([k, v, copy, link], i) => `
    <div class="card net reveal" data-spot style="--i:${i % 3}"><div class="net-t"><span class="net-k">${k}</span>
      ${link ? `<a class="net-v" href="${link}" target="_blank" rel="noopener noreferrer">${v.replace('https://', '')}</a>` : `<span class="net-v">${v}</span>`}</div>
      ${copy ? `<button class="copy" type="button" aria-label="Copy ${k}" data-copy="${v}">${ICONS.copy}</button>` : ''}</div>`).join('');
  grid.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copy, b)));
  document.getElementById('foot-domain').textContent = REGISTER.brand.domain;
}

// ---- motion systems
export function initProgress() {
  const bar = document.getElementById('progress'); let queued = false;
  const upd = () => { queued = false; const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd); upd();
}

export function initReveal() {
  const items = [...document.querySelectorAll('.reveal')];
  const byParent = new Map();
  items.forEach((el) => { const l = byParent.get(el.parentElement) || []; l.push(el); byParent.set(el.parentElement, l); });
  byParent.forEach((list) => list.forEach((el, i) => el.style.setProperty('--i', Math.min(i, 6))));
  if (isReduced() || !('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('shown')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('shown'); io.unobserve(e.target); } }), { threshold: 0.05, rootMargin: '0px 0px -10% 0px' });
  items.forEach((el) => io.observe(el));
}

export function initSpotlight() {
  document.addEventListener('pointermove', (e) => {
    if (isReduced()) return;
    const el = e.target.closest?.('[data-spot], .row');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

export function initParallax() {
  const layers = [...document.querySelectorAll('[data-depth]')];
  const hero = document.getElementById('hero');
  let px = 0.5, py = 0.5, queued = false;
  const paint = () => {
    queued = false;
    if (isReduced()) { layers.forEach((l) => { l.style.transform = ''; }); return; }
    if (scrollY > hero.offsetHeight + 200) return;
    layers.forEach((l) => {
      const d = parseFloat(l.dataset.depth);
      l.style.transform = `translate3d(${((px - 0.5) * d * 120).toFixed(1)}px, ${(scrollY * d * -0.6 + (py - 0.5) * d * 80).toFixed(1)}px, 0)`;
    });
  };
  const q = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', q, { passive: true });
  hero.addEventListener('pointermove', (e) => { px = e.clientX / innerWidth; py = e.clientY / innerHeight; q(); }, { passive: true });
  q();
}

export function initScrollSpy() {
  const map = { hero: 'top', market: 'market', agents: 'agents', pipeline: 'pipeline', network: 'network' };
  const set = (id) => document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) set(map[e.target.id]); }), { rootMargin: '-40% 0px -55% 0px' });
  Object.keys(map).forEach((id) => io.observe(document.getElementById(id)));
}
