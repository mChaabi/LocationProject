import { AfterViewInit, Component, ElementRef, OnDestroy, output, signal, viewChild } from '@angular/core';

@Component({
  selector: 'app-signature-pad', standalone: true,
  template: `
    <div class="pad" [class.active]="active()">
      <canvas #cv (pointerdown)="down($event)" (pointermove)="move($event)"
              (pointerup)="up()" (pointercancel)="up()" (pointerleave)="up()"></canvas>
      <span class="baseline"></span>
      @if (empty()) { <span class="ph">✍️ Signez ici avec le doigt ou la souris</span> }
      <button type="button" class="clear" (click)="clear()" [disabled]="empty()">Effacer</button>
    </div>`,
  styles: [`
    .pad { position:relative; border:2px dashed #c7d2fe; border-radius:18px; background:#fff; transition:border-color .3s, box-shadow .3s; }
    .pad.active { border-style:solid; border-color:var(--primary); box-shadow:0 0 0 6px rgba(79,70,229,.08); }
    canvas { display:block; width:100%; height:180px; touch-action:none; cursor:crosshair; border-radius:16px; }
    .baseline { position:absolute; left:6%; right:6%; bottom:46px; height:1px; background:#e2e8f0; pointer-events:none; }
    .ph { position:absolute; inset:0; display:grid; place-items:center; color:var(--muted); pointer-events:none; animation:fadeIn .5s both; }
    .clear { position:absolute; right:10px; bottom:10px; padding:7px 14px; border:0; border-radius:99px; background:var(--bg); cursor:pointer; font:600 .78rem 'Inter'; transition:background .25s; }
    .clear:hover:not(:disabled) { background:#fee2e2; color:#b91c1c; } .clear:disabled { opacity:.4; cursor:default; }
  `]
})
export class SignaturePadComponent implements AfterViewInit, OnDestroy {
  private cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  changed = output<boolean>();            // true once the signature is long enough to be real
  empty = signal(true);
  active = signal(false);

  private ctx!: CanvasRenderingContext2D;
  private last = { x: 0, y: 0 };
  private length = 0;
  private ok = false;
  private width = 0;
  private ro?: ResizeObserver;

  ngAfterViewInit() {
    this.setup();
    this.ro = new ResizeObserver(() => {
      if (Math.abs(this.cv().nativeElement.getBoundingClientRect().width - this.width) > 4) this.setup();
    });
    this.ro.observe(this.cv().nativeElement);
  }
  ngOnDestroy() { this.ro?.disconnect(); }

  private setup() {
    const c = this.cv().nativeElement, r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    this.width = r.width;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const ctx = c.getContext('2d')!;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1220';
    this.ctx = ctx;
    this.length = 0;
    this.empty.set(true);
    if (this.ok) { this.ok = false; this.changed.emit(false); }
  }

  private pt(e: PointerEvent) {
    const r = this.cv().nativeElement.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  down(e: PointerEvent) {
    e.preventDefault();
    this.cv().nativeElement.setPointerCapture(e.pointerId);
    this.active.set(true);
    this.last = this.pt(e);
    this.ctx.beginPath();
    this.ctx.arc(this.last.x, this.last.y, 0.6, 0, Math.PI * 2);   // a tap leaves a dot
    this.ctx.stroke();
    this.ctx.beginPath();
    this.ctx.moveTo(this.last.x, this.last.y);
  }

  move(e: PointerEvent) {
    if (!this.active()) return;
    const p = this.pt(e), mid = { x: (this.last.x + p.x) / 2, y: (this.last.y + p.y) / 2 };
    this.ctx.quadraticCurveTo(this.last.x, this.last.y, mid.x, mid.y);   // smooth curve through midpoints
    this.ctx.stroke();
    this.ctx.beginPath();
    this.ctx.moveTo(mid.x, mid.y);
    this.length += Math.hypot(p.x - this.last.x, p.y - this.last.y);
    this.last = p;
    this.empty.set(false);
    const ok = this.length > 90;
    if (ok !== this.ok) { this.ok = ok; this.changed.emit(ok); }
  }

  up() { this.active.set(false); }
  clear() { this.setup(); }
  toBlob(): Promise<Blob | null> { return new Promise(res => this.cv().nativeElement.toBlob(b => res(b), 'image/png')); }
}