const SEL = '.ui-card, .card, .car-card, .kpi, .tile, .plan, .ins, .feature-card, .value-item, .stat-card, .car, .res, .debt, .opt3, [data-3d]';

export function installAutoDepth() {
  if (matchMedia('(hover: none)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  let cur: HTMLElement | null = null, raf = 0, ev: PointerEvent | null = null;

  const reset = (el: HTMLElement | null) => {
    if (!el || el.dataset['d3'] !== '1') return;        // only undo what this script did
    el.style.removeProperty('transform'); el.style.removeProperty('transition'); delete el.dataset['d3'];
  };
  const frame = () => {
    raf = 0; const e = ev; if (!e) return;
    if (root.dataset['fx'] === 'lite') { reset(cur); cur = null; return; }
    const el = (e.target as HTMLElement).closest?.(SEL) as HTMLElement | null;
    if (el !== cur) { reset(cur); cur = el; }
    if (!el || el.hasAttribute('data-no3d') || el.closest('[role=dialog], .m3, .dlg')) return;
    if (el.style.transform && el.dataset['d3'] !== '1') return;   // it places itself (3D ring, charts): hands off
    const a = document.activeElement as HTMLElement | null;
    if (a && el.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    const r = el.getBoundingClientRect();
    if (r.width > 900 || r.height > 700) return;
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height, max = r.width > 520 ? 1.5 : r.width > 320 ? 3 : 5;
    el.dataset['d3'] = '1';
    el.style.setProperty('transition', 'transform .12s ease-out', 'important');
    el.style.setProperty('transform', `perspective(1000px) rotateX(${(-(py - .5) * 2 * max).toFixed(2)}deg) rotateY(${((px - .5) * 2 * max).toFixed(2)}deg)`, 'important');
  };
  document.addEventListener('pointermove', e => { ev = e; if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
  document.addEventListener('pointerout', e => { if (cur && !cur.contains(e.relatedTarget as Node)) { reset(cur); cur = null; } }, { passive: true });
}