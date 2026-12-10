const SEL = '.ui-card, .card, .car-card, .kpi, .tile, .plan, .ins, .feature-card, .value-item, .stat-card, .car, .res, .debt, .opt3, .perm3, .st3, [data-3d]';

export function installAutoDepth() {
  if (matchMedia('(hover: none)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let cur: HTMLElement | null = null;
  const reset = (el: HTMLElement | null) => {
    if (!el) return;
    el.style.removeProperty('transform'); el.style.removeProperty('transition'); el.classList.remove('d3');
  };
  document.addEventListener('pointermove', e => {
    const el = (e.target as HTMLElement).closest?.(SEL) as HTMLElement | null;
    if (el !== cur) { reset(cur); cur = el; }
    if (!el || el.hasAttribute('data-no3d') || el.closest('[role=dialog], .m3, .dlg')) return;
    const a = document.activeElement as HTMLElement | null;
    if (a && el.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;       // never move a card while typing in it
    const r = el.getBoundingClientRect();
    if (r.width > 900 || r.height > 700) return;                                       // page-wide blocks stay still
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height, max = r.width > 520 ? 2 : r.width > 320 ? 4 : 7;
    el.style.setProperty('transition', 'transform .12s ease-out, filter .3s', 'important');
    el.style.setProperty('transform', `perspective(1000px) rotateX(${(-(py - .5) * 2 * max).toFixed(2)}deg) rotateY(${((px - .5) * 2 * max).toFixed(2)}deg) translateZ(10px)`, 'important');
    el.classList.add('d3');
  }, { passive: true });
  document.addEventListener('pointerout', e => { if (cur && !cur.contains(e.relatedTarget as Node)) { reset(cur); cur = null; } }, { passive: true });
}