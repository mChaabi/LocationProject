import { Component, ElementRef, OnDestroy, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarService } from '../services/car-service';


@Component({
  selector: 'app-showroom', standalone: true, imports: [RouterLink],
  template: `
    @if (list().length >= 3) {
      <section class="show" #root>
        <span class="eyebrow">NOTRE FLOTTE</span>
        <h2>Voitures <em>à la une</em></h2>
        <p class="sub">Faites glisser pour tourner · cliquez sur la voiture de face</p>

        <div class="scene" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointerleave)="up()" (pointercancel)="up()" (pointerenter)="hover = true" (mouseleave)="hover = false">
          <div class="floor"></div>
          <div class="ring" [class.snap]="snap()" [style.transform]="'translateZ(' + -radius() + 'px) rotateY(' + rot() + 'deg)'">
            @for (c of list(); track c.id; let i = $index) {
              <a class="card" [class.front]="front() === i" [style.transform]="'rotateY(' + i * step() + 'deg) translateZ(' + radius() + 'px)'" (click)="pick($event, i)">
                <div class="img"><span>{{ c.marque[0] }}</span>@if (c.imageUrL) { <img [src]="c.imageUrL" [alt]="c.modele" draggable="false" loading="lazy" (error)="$any($event.target).remove()"> }</div>
                <div class="inf"><small>{{ c.marque }}</small><b>{{ c.modele }}</b></div>
              </a>
            }
          </div>
          <button type="button" class="nav l" (click)="go(-1)" aria-label="Précédente">‹</button>
          <button type="button" class="nav r" (click)="go(1)" aria-label="Suivante">›</button>
        </div>

        @if (cur(); as c) {
          <div class="info">
            <div class="who"><small>{{ c.marque }}</small><b>{{ c.modele }}</b></div>
            <div class="chips"><span>⚙️ {{ c.typeBoite }}</span><span>🎨 {{ c.couleur }}</span><span>📅 {{ c.annee }}</span></div>
            <div class="pr"><b>{{ c.prixJournalier }}€</b><i>/jour</i></div>
            <a class="btn" [routerLink]="['/cars', c.id]">Voir les détails →</a>
          </div>
        }
        <a routerLink="/cars" class="all">Voir tout le catalogue</a>
      </section>
    }`,
  styles: [`
    .show { padding:70px 20px 50px; text-align:center; overflow:hidden; } .eyebrow { color:var(--primary); font:700 .72rem 'Inter'; letter-spacing:.18em; } h2 { margin:6px 0 4px; font-size:clamp(1.9rem,4vw,2.8rem); } h2 em { color:var(--primary); font-style:normal; } .sub { margin:0 0 6px; color:var(--muted); }
    .scene { position:relative; height:420px; perspective:1300px; cursor:grab; touch-action:pan-y; user-select:none; } .scene:active { cursor:grabbing; }
    .floor { position:absolute; left:50%; bottom:22px; width:520px; height:80px; margin-left:-260px; border-radius:50%; background:radial-gradient(closest-side, rgba(79,70,229,.3), transparent); }
    .ring { position:absolute; left:50%; top:26px; width:250px; height:330px; margin-left:-125px; transform-style:preserve-3d; } .ring.snap { transition:transform .6s var(--ease-cine); }
    .card { position:absolute; inset:0; display:block; overflow:hidden; border-radius:22px; background:#fff; border:1px solid var(--line); box-shadow:0 20px 44px rgba(15,23,42,.16); backface-visibility:hidden; text-align:left; color:inherit; filter:brightness(.82); transition:filter .5s, box-shadow .5s; }
    .card.front { filter:none; box-shadow:0 30px 70px rgba(79,70,229,.4); }
    .img { position:relative; height:225px; display:grid; place-items:center; background:linear-gradient(135deg,#4f46e5,#7c3aed); color:#fff; font:800 3.4rem 'Inter'; pointer-events:none; } .img img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
    .inf { display:grid; gap:2px; padding:14px 16px; } .inf small { color:var(--muted); letter-spacing:.08em; text-transform:uppercase; font-size:.65rem; } .inf b { font-size:1.1rem; }
    .nav { position:absolute; top:44%; z-index:3; width:46px; height:46px; border:0; border-radius:50%; background:#fff; box-shadow:0 10px 26px rgba(15,23,42,.2); cursor:pointer; font-size:1.6rem; transition:transform .3s var(--ease); } .nav:hover { transform:scale(1.12); } .nav.l { left:max(8px, calc(50% - 440px)); } .nav.r { right:max(8px, calc(50% - 440px)); }
    .info { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:14px 26px; max-width:860px; margin:6px auto 0; padding:18px 24px; background:var(--card); border:1px solid var(--line); border-radius:22px; box-shadow:var(--shadow); }
    .who { text-align:left; } .who small { display:block; color:var(--muted); text-transform:uppercase; letter-spacing:.08em; font-size:.7rem; } .who b { font-size:1.3rem; }
    .chips { display:flex; flex-wrap:wrap; gap:8px; } .chips span { padding:6px 12px; border-radius:99px; background:#f1f5f9; font:600 .78rem 'Inter'; }
    .pr b { font-size:1.6rem; color:var(--primary); } .pr i { color:var(--muted); font-style:normal; }
    .all { display:inline-block; margin-top:22px; color:var(--primary); font:700 .95rem 'Inter'; border-bottom:2px solid transparent; transition:border-color .3s; } .all:hover { border-color:var(--primary); }
    @media (max-width:640px) { .scene { height:370px; } .nav.l { left:4px; } .nav.r { right:4px; } .who { text-align:center; } }
  `]
})
export class ShowroomComponent implements OnDestroy {
  private cars = inject(CarService);
  private router = inject(Router);
  root = viewChild<ElementRef<HTMLElement>>('root');
  list = computed(() => this.cars.cars().filter(c => c.disponible !== false).slice(0, 12));
  step = computed(() => 360 / Math.max(1, this.list().length));
  radius = computed(() => Math.max(300, Math.round(140 / Math.tan(Math.PI / Math.max(3, this.list().length)))));
  rot = signal(0); snap = signal(false);
  front = computed(() => { const n = this.list().length; return n ? Math.round((((-this.rot() % 360) + 360) % 360) / this.step()) % n : 0; });
  cur = computed(() => this.list()[this.front()]);

  hover = false;
  private dragging = false; private lastX = 0; private moved = 0; private vel = 0; private raf = 0; private visible = false; private io?: IntersectionObserver;
  private reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    if (!this.cars.cars().length) this.cars.getAllCars();
    effect(() => {                                           // run only while the section is on screen
      const el = this.root()?.nativeElement;
      if (el && !this.io) { this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible && !this.raf) this.raf = requestAnimationFrame(this.loop); }); this.io.observe(el); }
    });
  }
  ngOnDestroy() { cancelAnimationFrame(this.raf); this.io?.disconnect(); }

  private loop = () => {
    if (!this.visible) { this.raf = 0; return; }
    if (!this.dragging && !this.snap()) {
      if (Math.abs(this.vel) > .05) { this.rot.update(r => r + this.vel); this.vel *= .95; }
      else if (!this.hover && !this.reduce && document.documentElement.dataset['fx'] !== 'lite') this.rot.update(r => r - .08);
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  down(e: PointerEvent) { this.dragging = true; this.lastX = e.clientX; this.moved = 0; this.vel = 0; this.snap.set(false); }
  move(e: PointerEvent) { if (!this.dragging) return; const dx = e.clientX - this.lastX; this.lastX = e.clientX; this.moved += Math.abs(dx); this.vel = dx * .25; this.rot.update(r => r + dx * .25); }
  up() { this.dragging = false; }

  private turnTo(i: number) {
    const target = -i * this.step(), k = Math.round((this.rot() - target) / 360);
    this.snap.set(true); this.rot.set(target + k * 360); this.vel = 0;
    setTimeout(() => this.snap.set(false), 650);
  }
  go(d: number) { const n = this.list().length; this.turnTo((this.front() + d + n) % n); }
  pick(e: Event, i: number) {
    e.preventDefault();
    if (this.moved > 6) return;
    if (i === this.front()) this.router.navigate(['/cars', this.list()[i].id]); else this.turnTo(i);
  }
}