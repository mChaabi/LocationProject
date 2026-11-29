/** A small bubble flies from one element to another (skipped if the user prefers reduced motion) */
export function fly(from: HTMLElement, to: HTMLElement, text: string) {
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const chip = document.createElement('div');
  chip.textContent = text;
  chip.style.cssText = 'position:fixed;left:0;top:0;z-index:4000;padding:6px 12px;border-radius:99px;background:#4f46e5;color:#fff;' +
    'font:700 .8rem Inter,sans-serif;pointer-events:none;box-shadow:0 10px 24px rgba(79,70,229,.45)';
  document.body.appendChild(chip);
  const x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = b.left + b.width / 2, y2 = b.top + b.height / 2;
  const anim = chip.animate([
    { transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1 },
    { transform: `translate(${(x1 + x2) / 2}px,${Math.min(y1, y2) - 70}px) scale(1.15)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${x2}px,${y2}px) scale(.5)`, opacity: 0.2 }
  ], { duration: 750, easing: 'cubic-bezier(.22,1,.36,1)' });
  anim.onfinish = () => chip.remove();
}