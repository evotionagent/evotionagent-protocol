import { isReduced } from './ui.js';

// Three statements. Rotation: 3400 ms hold, 260 ms out, 360 ms in (measured off the reference).
const STATEMENTS = [
  ['Trading minds that argue with the tape.', 'Built on Elysium, bound by an exit plan.'],
  ['Every position starts with a way out.', 'Entry comes second, always.'],
  ['Conviction needs a rulebook.', 'Ours is written ahead of the trade.'],
];

export function initHero() {
  const h = document.getElementById('stmt-h');
  const dots = document.getElementById('stmt-dots');
  const [a, b] = [h.querySelector('.h1-a'), h.querySelector('.h1-b')];
  let i = 0, timer = null, hovering = false;

  dots.innerHTML = STATEMENTS.map((_, n) => `<button type="button" role="tab" aria-label="Show statement ${n + 1}" aria-selected="${n === 0}"><span></span></button>`).join('');
  const paint = () => {
    a.textContent = STATEMENTS[i][0]; b.textContent = STATEMENTS[i][1];
    [...dots.children].forEach((d, n) => d.setAttribute('aria-selected', String(n === i)));
  };
  const go = (n) => {
    if (isReduced()) { i = n; paint(); return; }
    h.classList.remove('line-in'); h.classList.add('line-out');
    setTimeout(() => { i = n; paint(); h.classList.remove('line-out'); void h.offsetWidth; h.classList.add('line-in'); }, 260);
  };
  const start = () => { stop(); if (isReduced()) return; timer = setInterval(() => { if (!hovering && !document.hidden) go((i + 1) % STATEMENTS.length); }, 3400); };
  const stop = () => { clearInterval(timer); timer = null; };
  dots.addEventListener('click', (e) => { const n = [...dots.children].indexOf(e.target.closest('button')); if (n >= 0 && n !== i) { go(n); start(); } });
  h.parentElement.addEventListener('pointerenter', () => { hovering = true; });
  h.parentElement.addEventListener('pointerleave', () => { hovering = false; });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', start);
  paint(); start();
}
