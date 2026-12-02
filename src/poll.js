// Visibility-aware poller with exponential backoff.
// Success: next run after `interval`. Failure: base * 2^(n-1), capped at `interval`.
// Hidden tab: timer cleared and the request aborted. Visible again: fetch immediately.
export function createPoller(task, { interval, base = 2000, onOk, onError }) {
  let timer = null, fails = 0, ctrl = null, running = false;
  const clear = () => { clearTimeout(timer); timer = null; };
  const schedule = (ms) => { clear(); timer = setTimeout(run, ms); };

  async function run() {
    if (document.hidden || running) return;
    running = true;
    ctrl = new AbortController();
    const guard = setTimeout(() => ctrl.abort(), 15000);
    try {
      const result = await task(ctrl.signal);
      fails = 0; running = false; clearTimeout(guard);
      onOk?.(result);
      schedule(interval);
    } catch (err) {
      clearTimeout(guard); running = false;
      if (document.hidden) return; // aborted by hide; visible handler restarts
      fails += 1;
      onError?.(err, fails);
      schedule(Math.min(interval, base * 2 ** (fails - 1)));
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clear(); ctrl?.abort(); } else { clear(); run(); }
  });
  return { start: run, refresh: () => { clear(); run(); } };
}

export async function fetchJson(url, signal) {
  const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
