export function installPerfGuard() {
  const root = document.documentElement;
  const saved = localStorage.getItem('fx');
  if (saved) { root.dataset['fx'] = saved; return; }
  const weak = matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as any).deviceMemory ?? 8) <= 4;
  if (weak) { root.dataset['fx'] = 'lite'; return; }
  root.dataset['fx'] = 'full';
  setTimeout(() => {                                   // measure 2 seconds of real frames after the page is calm
    let n = 0, t0 = 0;
    const tick = (t: number) => { if (!t0) t0 = t; n++; if (t - t0 >= 2000) { if (n * 1000 / (t - t0) < 45) root.dataset['fx'] = 'lite'; return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, 2500);
}
export function setFx(v: 'lite' | 'full') { document.documentElement.dataset['fx'] = v; localStorage.setItem('fx', v); }