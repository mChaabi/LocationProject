import { AfterViewInit, Directive, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches;

/** Runs cb the first time the element is visible */
function onView(el: Element, cb: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined' || reduced()) { cb(); return () => {}; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { cb(); io.disconnect(); } }, { threshold: 0.15 });
  io.observe(el);
  return () => io.disconnect();
}

@Directive({ selector: '[appCount]', standalone: true })
export class CountDirective {
  appCount = input<number | null>(0);
  fmt = input<(n: number) => string>(n => String(Math.round(n)), { alias: 'countFmt' });
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private cur = 0; private raf = 0;
  constructor() {
    effect(() => {
      const to = this.appCount() ?? 0, f = this.fmt(), from = this.cur;
      cancelAnimationFrame(this.raf);
      if (reduced()) { this.cur = to; this.el.textContent = f(to); return; }
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1100);
        this.cur = from + (to - from) * (1 - Math.pow(1 - k, 4));
        this.el.textContent = f(this.cur);
        if (k < 1) this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    });
  }
}

/** <div appCine="up|zoom|blur|left|right" [cineDelay]="120"> */
@Directive({ selector: '[appCine]', standalone: true, host: { class: 'cine', '[style.--d]': 'delay() + "ms"' } })
export class CineDirective implements AfterViewInit, OnDestroy {
  appCine = input<string>('up');
  delay = input(0, { alias: 'cineDelay' });
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private stop = () => {};
  ngAfterViewInit() {
    this.el.classList.add('cine-' + (this.appCine() || 'up'));
    this.stop = onView(this.el, () => this.el.classList.add('in'));
  }
  ngOnDestroy() { this.stop(); }
}

/** <h1 appSplit>…</h1>: static headings only (the text nodes are rebuilt) */
@Directive({ selector: '[appSplit]', standalone: true })
export class SplitDirective implements AfterViewInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private n = 0;
  private stop = () => {};
  ngAfterViewInit() {
    if (reduced()) return;
    this.wrap(this.el);
    this.el.classList.add('split');
    this.stop = onView(this.el, () => this.el.classList.add('go'));
  }
  ngOnDestroy() { this.stop(); }
  private wrap(node: Node) {
    [...node.childNodes].forEach(c => {
      if (c.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        (c.textContent ?? '').split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement('span'); w.className = 'w';
          const s = document.createElement('span'); s.textContent = part; s.style.setProperty('--i', String(this.n++));
          w.append(s); frag.append(w);
        });
        c.parentNode!.replaceChild(frag, c);
      } else if (c.nodeType === Node.ELEMENT_NODE) this.wrap(c);
    });
  }
}

/** <div appTilt> or [appTilt]="6": 3D tilt and glare following the pointer. Use on cards without their own hover transform. */
@Directive({ selector: '[appTilt]', standalone: true, host: { class: 'tilt', '(pointermove)': 'move($event)', '(pointerleave)': 'leave()' } })
export class TiltDirective {
  appTilt = input<number | ''>(8);
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private ok = canHover();
  move(e: PointerEvent) {
    if (!this.ok || e.pointerType === 'touch') return;
    const r = this.el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    const max = Number(this.appTilt()) || 8;
    this.el.style.setProperty('--ry', `${(px - .5) * 2 * max}deg`);
    this.el.style.setProperty('--rx', `${-(py - .5) * 2 * max}deg`);
    this.el.style.setProperty('--gx', `${px * 100}%`);
    this.el.style.setProperty('--gy', `${py * 100}%`);
    this.el.classList.add('tilting');
  }
  leave() { this.el.style.setProperty('--rx', '0deg'); this.el.style.setProperty('--ry', '0deg'); this.el.classList.remove('tilting'); }
}

/** <a appMagnetic>: the button leans toward the cursor */
@Directive({ selector: '[appMagnetic]', standalone: true, host: { '(pointermove)': 'move($event)', '(pointerleave)': 'leave()' } })
export class MagneticDirective {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private ok = canHover();
  move(e: PointerEvent) {
    if (!this.ok) return;
    const r = this.el.getBoundingClientRect();
    this.el.style.transition = 'transform .1s linear';
    this.el.style.transform = `translate(${(e.clientX - (r.left + r.width / 2)) * .25}px, ${(e.clientY - (r.top + r.height / 2)) * .35}px)`;
  }
  leave() { this.el.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1)'; this.el.style.transform = ''; }
}

/** <img appParallax="0.15">: moves slower than the page while scrolling */
@Directive({ selector: '[appParallax]', standalone: true })
export class ParallaxDirective implements AfterViewInit, OnDestroy {
  appParallax = input<number | ''>(0.12);
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private raf = 0;
  private on = () => {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      const r = this.el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      this.el.style.transform = `translate3d(0, ${(-(r.top + r.height / 2 - innerHeight / 2) * (Number(this.appParallax()) || .12)).toFixed(1)}px, 0)`;
    });
  };
  ngAfterViewInit() { if (reduced()) return; addEventListener('scroll', this.on, { passive: true }); this.on(); }
  ngOnDestroy() { removeEventListener('scroll', this.on); cancelAnimationFrame(this.raf); }

  
}
/** On a container: sets --px / --py (-1..1) from the cursor so children can move by depth */
@Directive({ selector: '[appDepth]', standalone: true, host: { '(pointermove)': 'move($event)', '(pointerleave)': 'leave()' } })
export class DepthDirective {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private ok = canHover();
  move(e: PointerEvent) {
    if (!this.ok) return;
    const r = this.el.getBoundingClientRect();
    this.el.style.setProperty('--px', String(((e.clientX - r.left) / r.width - .5) * 2));
    this.el.style.setProperty('--py', String(((e.clientY - r.top) / r.height - .5) * 2));
  }
  leave() { this.el.style.setProperty('--px', '0'); this.el.style.setProperty('--py', '0'); }
}

/** A soft light follows the cursor inside the element */
@Directive({ selector: '[appSpot]', standalone: true, host: { class: 'spot', '(pointermove)': 'move($event)' } })
export class SpotDirective {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  move(e: PointerEvent) {
    const r = this.el.getBoundingClientRect();
    this.el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    this.el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }
}