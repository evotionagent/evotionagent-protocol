import { REGISTER } from './registry.js';
import { gateContract } from './gate.js';
import { createPoller, fetchJson } from './poll.js';
import { fmtPrice, fmtPct, fmtUsd, num, ok, DASH } from './format.js';
import { ICONS } from './icons.js';
import { copyText, isReduced } from './ui.js';

const $ = (id) => document.getElementById(id);
const SLOTS = REGISTER.marketSource.rows;
const state = { rows: [], hasData: false, error: null, ownPair: null, ownError: null };

// ---------- logo tile with letter fallback
export function logoTile(token, cls = '') {
  const el = document.createElement('span');
  el.className = `tile-logo ${cls}`.trim();
  el.textContent = (token.symbol || '?').trim().charAt(0).toUpperCase();
  if (token.image) {
    const img = new Image();
    img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => img.remove());
    img.src = token.image;
    el.append(img);
  }
  return el;
}
const brandTile = () => {
  const el = document.createElement('span');
  el.className = 'tile-logo brand';
  el.innerHTML = '<img src="/img/logo-64.png" alt="" width="36" height="36" />';
  el.firstChild.addEventListener('error', () => { el.className = 'tile-logo'; el.textContent = 'E'; });
  return el;
};

// ---------- count-up with flash on change
function setNum(cell, value, fmt, { cls } = {}) {
  const prev = cell._v;
  cell._v = value;
  if (cls) { cell.classList.toggle('up', ok(value) && value > 0); cell.classList.toggle('down', ok(value) && value < 0); }
  cancelAnimationFrame(cell._raf);
  if (!ok(value)) { cell.textContent = DASH; return; }
  if (isReduced() || !ok(prev) || prev === value) { cell.textContent = fmt(value); return; }
  cell.classList.remove('flash'); void cell.offsetWidth; cell.classList.add('flash');
  const t0 = performance.now(), dur = 650;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    cell.textContent = fmt(prev + (value - prev) * e);
    if (k < 1) cell._raf = requestAnimationFrame(step); else cell.textContent = fmt(value);
  };
  cell._raf = requestAnimationFrame(step);
}

// ---------- row construction
function buildRow(rank, { own = false } = {}) {
  const el = document.createElement('div');
  el.className = `row${own ? ' own' : ''}`;
  el.setAttribute('role', 'row');
  el.innerHTML = `
    <span class="rank" role="cell">${rank}</span>
    <div class="tok" role="cell"><span class="logo-host"></span><span class="tok-t"><b></b><span></span></span></div>
    <button class="copy" type="button" aria-label="Copy token address">${ICONS.copy}</button>
    <div class="metrics">
      <span class="cell price" data-label="Price" role="cell">${DASH}</span>
      <span class="cell chg" data-label="24h" role="cell">${DASH}</span>
      <span class="cell vol" data-label="Volume" role="cell">${DASH}</span>
      <span class="cell liq" data-label="Depth" role="cell">${DASH}</span>
    </div>`;
  el.r = {
    host: el.querySelector('.logo-host'), name: el.querySelector('.tok-t b'), sub: el.querySelector('.tok-t span'),
    price: el.querySelector('.price'), chg: el.querySelector('.chg'), vol: el.querySelector('.vol'), liq: el.querySelector('.liq'), copy: el.querySelector('.copy'),
  };
  el.r.copy.addEventListener('click', () => { if (el._addr) copyText(el._addr, el.r.copy, 'Address copied'); });
  return el;
}
function skeletonRow(rank, i) {
  const el = buildRow(rank);
  el.classList.add('sk', 'fade-in'); el.style.setProperty('--i', i);
  el.r.host.append(Object.assign(document.createElement('span'), { className: 'tile-logo' }));
  el.r.name.innerHTML = '<span class="bar-sk" style="width:84px"></span>'; el.r.sub.innerHTML = '<span class="bar-sk" style="width:56px;height:9px;margin-top:6px"></span>';
  [el.r.price, el.r.chg, el.r.vol, el.r.liq].forEach((c) => { c.innerHTML = '<span class="bar-sk" style="width:64px;margin-left:auto"></span>'; });
  el.r.copy.disabled = true;
  return el;
}

const rowsEl = () => $('rows');
let ownRow, slots = [];

function ensureBoard() {
  const host = rowsEl();
  host.innerHTML = '';
  ownRow = buildRow(1, { own: true });
  host.append(ownRow);
  slots = Array.from({ length: SLOTS }, (_, i) => { const s = skeletonRow(i + 2, i); host.append(s); return s; });
  renderOwn();
}

function fillRow(el, t, i, firstFill) {
  const same = el._id === t.id;
  if (el.classList.contains('sk') || el.classList.contains('errd')) {
    el.classList.remove('sk', 'errd', 'fade-in'); el.style.removeProperty('--i');
    el.classList.add('in'); requestAnimationFrame(() => requestAnimationFrame(() => { el.style.setProperty('--i', i); el.classList.add('go'); }));
    [el.r.price, el.r.chg, el.r.vol, el.r.liq].forEach((c) => { c.textContent = DASH; c._v = undefined; });
  }
  if (!same) {
    el._id = t.id; el._addr = t.address;
    el.r.host.replaceChildren(logoTile(t));
    el.r.name.textContent = t.symbol; el.r.sub.textContent = t.name;
    [el.r.price, el.r.chg, el.r.vol, el.r.liq].forEach((c) => { c._v = undefined; });
  }
  el.r.copy.disabled = !t.address;
  setNum(el.r.price, t.price, fmtPrice);
  setNum(el.r.chg, t.chg, fmtPct, { cls: true });
  setNum(el.r.vol, t.vol, fmtUsd);
  setNum(el.r.liq, t.liq, fmtUsd);
}

// ---------- own token row (row #1)
function renderOwn() {
  if (!ownRow) return;
  const r = ownRow.r;
  const gate = gateContract();
  const prevMode = ownRow._mode;
  const mode = gate === 'stated' ? 'live' : 'pending';
  if (mode === 'pending') {
    if (prevMode !== 'pending') {
      ownRow.classList.add('pending');
      r.host.replaceChildren(brandTile());
      r.name.innerHTML = 'Evotion<em class="badge" style="font-style:normal">' + (gate === 'unconfirmed' ? 'UNCONFIRMED' : 'SOON') + '</em>';
      r.sub.textContent = 'contract pending';
      [r.price, r.chg, r.vol, r.liq].forEach((c) => { c.textContent = '· · · · ·'; });
      r.copy.disabled = true; r.copy.setAttribute('aria-disabled', 'true');
      ownRow.setAttribute('aria-disabled', 'true');
      ownRow._mode = 'pending';
    }
    return;
  }
  // live
  if (prevMode !== 'live') {
    ownRow.classList.remove('pending');
    ownRow.removeAttribute('aria-disabled');
    r.copy.removeAttribute('aria-disabled');
    [r.price, r.chg, r.vol, r.liq].forEach((c) => { c.textContent = DASH; c._v = undefined; });
    ownRow._mode = 'live';
    ownRow._addr = REGISTER.contract.value;
    const own = { symbol: 'EVOTION', image: null };
    r.host.replaceChildren(brandTile());
    r.name.innerHTML = 'Evotion<em class="badge" style="font-style:normal">YOURS</em>';
    r.sub.textContent = REGISTER.contract.value.slice(0, 6) + '…' + REGISTER.contract.value.slice(-4);
    r.copy.disabled = false;
    void own;
  }
  const p = state.ownPair;
  if (p) {
    setNum(r.price, p.price, fmtPrice); setNum(r.chg, p.chg, fmtPct, { cls: true }); setNum(r.vol, p.vol, fmtUsd); setNum(r.liq, p.liq, fmtUsd);
    if (p.symbol) r.name.firstChild.textContent = p.symbol;
  }
}

function renderBoard() {
  const gate = gateContract();
  const own = gate === 'stated' ? REGISTER.contract.value.toLowerCase() : null;
  const list = state.rows.filter((t) => !(own && t.address && t.address.toLowerCase() === own)); // dedup
  slots.forEach((el, i) => {
    const t = list[i];
    if (t) fillRow(el, t, i, true);
    else if (state.hasData) { el.style.display = 'none'; } else if (state.error) { /* keep skeleton -> dash below */ }
    if (t) el.style.display = '';
  });
  if (state.error && !state.hasData) {
    slots.forEach((el) => { if (el.classList.contains('sk')) { el.classList.remove('sk'); el.classList.add('errd'); [el.r.price, el.r.chg, el.r.vol, el.r.liq].forEach((c) => { c.textContent = DASH; }); el.r.name.textContent = DASH; el.r.sub.textContent = 'no data'; el.r.host.replaceChildren(logoTile({ symbol: '–' })); } });
  }
}

// ---------- pills, note, tiles, ticker, orbits
function setPill(mode, text) {
  ['pill-hero', 'pill-market'].forEach((id) => { const p = $(id); p.dataset.state = mode; p.querySelector('.pill-text').textContent = text; });
}
function renderStatus() {
  const n = state.rows.length;
  if (state.error && state.hasData) setPill('err', 'Showing last good read · retrying');
  else if (state.error) setPill('err', 'Feed unreachable · retrying');
  else if (state.hasData) setPill('ok', `Feed live · ${n} pools`);
  else setPill('sync', 'Syncing the Elysium feed');
  const note = $('board-note');
  if (state.error) {
    note.classList.add('show');
    note.textContent = state.hasData
      ? `Source error (${state.error}). Showing the last good read, retrying with backoff.`
      : `Source error (${state.error}). Cells stay blank until the pool feed answers; retrying with backoff.`;
  } else note.classList.remove('show');
  if (state.ownError && gateContract() === 'stated') { note.classList.add('show'); note.textContent += (note.textContent ? ' ' : '') + `Own pair: ${state.ownError}.`; }
}

function renderTiles() {
  const rows = state.rows;
  if (!rows.length) return;
  const sumVol = rows.reduce((a, r) => a + (r.vol || 0), 0), sumLiq = rows.reduce((a, r) => a + (r.liq || 0), 0);
  const top = rows.filter((r) => ok(r.chg)).sort((a, b) => b.chg - a.chg)[0];
  const set = (id, v, fmt) => { const el = $(id); if (el._v === undefined) el._v = undefined; setNum(el, v, fmt); };
  set('t-count', rows.length, (v) => String(Math.round(v)));
  set('t-vol', sumVol, fmtUsd); set('t-liq', sumLiq, fmtUsd);
  const tt = $('t-top'); tt.textContent = ''; if (top) { tt.append(top.symbol); tt.insertAdjacentHTML('beforeend', `<small class="up">${fmtPct(top.chg)}</small>`); } else tt.textContent = DASH;
  $('hero-count').textContent = `${rows.length} pools in view`;
}

function tickerItem(t) {
  const el = document.createElement('span');
  el.className = 'tk';
  el.append(logoTile(t, 'sm'));
  el.insertAdjacentHTML('beforeend', `<span class="sym">${t.symbol.replace(/[<>&]/g, '')}</span><span class="px">${fmtPrice(t.price)}</span><span class="chg ${t.chg > 0 ? 'up' : t.chg < 0 ? 'down' : ''}">${fmtPct(t.chg)}</span>`);
  return el;
}
function renderTicker() {
  const track = $('ticker-track');
  const first = !track.dataset.live;
  const frag = document.createDocumentFragment();
  [0, 1].forEach(() => state.rows.forEach((t) => frag.append(tickerItem(t))));
  track.replaceChildren(frag);
  if (first) { track.dataset.live = '1'; track.animate([{ opacity: 0 }, { opacity: 1 }], { duration: isReduced() ? 0 : 600, easing: 'cubic-bezier(.22,1,.36,1)' }); }
}
function skeletonTicker() {
  const track = $('ticker-track');
  const one = () => '<span class="tk sk"><span class="tile-logo sm"></span><span class="bar-sk" style="width:48px"></span><span class="bar-sk" style="width:64px"></span><span class="bar-sk" style="width:44px"></span></span>';
  track.innerHTML = one().repeat(16);
}

let orbitsBuilt = false;
function renderOrbits() {
  if (orbitsBuilt || !state.rows.length) return;
  orbitsBuilt = true;
  const host = $('orbits');
  const rows = state.rows.slice(0, 10);
  rows.forEach((t, i) => {
    const outer = i >= 5, k = outer ? i - 5 : i, n = outer ? rows.length - 5 : Math.min(5, rows.length);
    const el = document.createElement('span');
    el.className = `orbit${i % 2 ? ' rev' : ''}`;
    el.style.setProperty('--r', outer ? '46cqw' : '35cqw');
    el.style.setProperty('--a0', `${(360 / n) * k + (outer ? 18 : 0)}deg`);
    el.style.setProperty('--dur', outer ? '64s' : '48s');
    el.style.setProperty('--d', `${i * 0.12}s`);
    el.append(logoTile(t));
    host.append(el);
  });
}

// ---------- tasks
const parsePool = (json) => {
  const inc = new Map((json.included || []).filter((x) => x.type === 'token').map((x) => [x.id, x.attributes]));
  return (json.data || []).map((p) => {
    const a = p.attributes || {}, tk = inc.get(p.relationships?.base_token?.data?.id) || {};
    const img = tk.image_url && !/missing/i.test(tk.image_url) ? tk.image_url : null;
    return {
      id: p.id, address: tk.address || null,
      symbol: (tk.symbol || (a.name || '').split('/')[0] || '?').trim(),
      name: tk.name || a.name || '', image: img,
      price: num(a.base_token_price_usd), chg: num(a.price_change_percentage?.h24), vol: num(a.volume_usd?.h24), liq: num(a.reserve_in_usd),
    };
  }).sort((a, b) => (b.vol ?? -1) - (a.vol ?? -1)).slice(0, SLOTS);
};

function marketPoller() {
  return createPoller((signal) => fetchJson(REGISTER.marketSource.url, signal), {
    interval: REGISTER.marketSource.pollMs,
    onOk: (json) => {
      const rows = parsePool(json);
      if (!rows.length) throw new Error('empty response');
      state.rows = rows; state.hasData = true; state.error = null;
      renderBoard(); renderTiles(); renderTicker(); renderOrbits(); renderStatus();
    },
    onError: (err, n) => { state.error = err.message || 'network'; renderStatus(); renderBoard(); if (n === 1 && !state.hasData) renderTilesError(); },
  });
}
function renderTilesError() { ['t-count', 't-vol', 't-liq', 't-top'].forEach((id) => { $(id).textContent = DASH; }); $('hero-count').textContent = '— pools in view'; }

function ownPoller() {
  const url = REGISTER.ownPairSource.template.replace('{CA}', REGISTER.contract.value);
  return createPoller((signal) => fetchJson(url, signal), {
    interval: REGISTER.marketSource.pollMs,
    onOk: (json) => {
      const pair = Array.isArray(json) ? json[0] : json?.pairs?.[0]; // pairs[0]
      if (!pair) { state.ownError = 'no pair listed yet'; renderStatus(); return; }
      state.ownError = null;
      state.ownPair = { price: num(pair.priceUsd), chg: num(pair.priceChange?.h24), vol: num(pair.volume?.h24), liq: num(pair.liquidity?.usd), symbol: pair.baseToken?.symbol || null };
      renderOwn(); renderStatus();
    },
    onError: (err) => { state.ownError = err.message || 'network'; renderStatus(); }, // last good pair stays on screen
  });
}

export function initMarket() {
  ensureBoard();
  skeletonTicker();
  renderStatus();
  marketPoller().start();
  if (gateContract() === 'stated' && REGISTER.ownPairSource.state === 'stated') ownPoller().start();
}
