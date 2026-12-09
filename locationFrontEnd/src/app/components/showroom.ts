import { Component, ElementRef, OnDestroy, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CineDirective, SplitDirective } from '../shared/cinematic';
import { CarService } from '../services/car-service';


@Component({
  selector: 'app-showroom', standalone: true, imports: [RouterLink, CineDirective, SplitDirective],
  template: `
    @if (list().length >= 3) {
      <section class="show">
        <h2 appSplit>Notre flotte <em>en 3D</em></h2>
        <p appCine="up" class="sub">Faites glisser pour tourner · cliquez sur la voiture de face</p>
        <div class="scene" #scene (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointerleave)="up()" (pointercancel)="up()">
          <div class="floor"></div>
          <div class="ring" [style.transform]="'translateZ(' + -radius() + 'px) rotateY(' + rot() + 'deg)'">
            @for (c of list(); track c.id; let i = $index) {
              <a class="card" [class.front]="front() === i" [style.transform]="'rotateY(' + i * step() + 'deg) translateZ(' + radius() + 'px)'" (click)="pick($event, c.id!)">
                <div class="img"><span>{{ c.marque[0] }}</span>@if (c.imageUrL) { <img [src]="c.imageUrL" [alt]="c.modele" draggable="false" (error)="$any($event.target).remove()"> }</div>
                <div class="inf"><small>{{ c.marque }}</small><b>{{ c.modele }}</b><em>{{ c.prixJournalier }}€ <i>/jour</i></em></div>
              </a>
            }
          </div>
        </div>
      </section>
    }`,
  styles: [`
    .show { padding:70px 0 40px; text-align:center; overflow:hidden; } .sub { color:var(--muted); margin:0 0 10px; }
    .scene { position:relative; height:430px; perspective:1300px; cursor:grab; touch-action:pan-y; user-select:none; } .scene:active { cursor:grabbing; }
    .floor { position:absolute; left:50%; bottom:20px; width:520px; height:90px; margin-left:-260px; border-radius:50%; background:radial-gradient(closest-side, rgba(79,70,229,.35), transparent); filter:blur(10px); }
    .ring { position:absolute; left:50%; top:30px; width:250px; height:340px; margin-left:-125px; transform-style:preserve-3d; }
    .card { position:absolute; inset:0; display:block; overflow:hidden; border-radius:22px; background:#fff; border:1px solid var(--line); box-shadow:0 22px 50px rgba(15,23,42,.18); backface-visibility:hidden; text-align:left; color:inherit;
      transition:box-shadow .5s, filter .5s; filter:brightness(.8) saturate(.8); } .card.front { filter:none; box-shadow:0 34px 80px rgba(79,70,229,.45); }
    .img { position:relative; height:215px; display:grid; place-items:center; background:linear-gradient(135deg,#4f46e5,#7c3aed); color:#fff; font:800 3.4rem 'Inter'; pointer-events:none; } .img img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
    .inf { display:grid; gap:2px; padding:14px 16px; } .inf small { color:var(--muted); letter-spacing:.08em; text-transform:uppercase; font-size:.65rem; } .inf b { font-size:1.1rem; } .inf em { color:var(--primary); font:800 1.1rem 'Inter'; font-style:normal; } .inf i { color:var(--muted); font:500 .7rem 'Inter'; font-style:normal; }
    @media (max-width:640px) { .scene { height:380px; } }
  `]
})
export class ShowroomComponent implements OnInit, OnDestroy {
  private cars = inject(CarService);
  private router = inject(Router);
  scene = viewChild<ElementRef<HTMLElement>>('scene');
  list = computed(() => this.cars.cars().filter(c => c.disponible !== false).slice(0, 12));
  step = computed(() => 360 / Math.max(1, this.list().length));
  radius = computed(() => Math.max(300, Math.round(280 / 2 / Math.tan(Math.PI / Math.max(3, this.list().length)))));
  rot = signal(0);
  front = computed(() => { const n = this.list().length; return n ? Math.round((((-this.rot() % 360) + 360) % 360) / this.step()) % n : 0; });

  private dragging = false; private lastX = 0; private moved = 0; private vel = 0; private raf = 0;
  ngOnInit() {
    if (!this.cars.cars().length) this.cars.getAllCars();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = () => {
      if (!this.dragging) {
        this.rot.update(r => r + this.vel);
        this.vel *= 0.95;                                                    // inertia after a drag
        const el = this.scene()?.nativeElement, r = el?.getBoundingClientRect();
        if (!reduce && Math.abs(this.vel) < .05 && r && r.bottom > 0 && r.top < innerHeight) this.rot.update(v => v - 0.08);   // idle spin, only on screen
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  ngOnDestroy() { cancelAnimationFrame(this.raf); }
  down(e: PointerEvent) { this.dragging = true; this.lastX = e.clientX; this.moved = 0; this.vel = 0; }
  move(e: PointerEvent) { if (!this.dragging) return; const dx = e.clientX - this.lastX; this.lastX = e.clientX; this.moved += Math.abs(dx); this.vel = dx * .25; this.rot.update(r => r + dx * .25); }
  up() { this.dragging = false; }
  pick(e: Event, id: number) {
    e.preventDefault();
    if (this.moved > 6) return;
    const i = this.list().findIndex(c => c.id === id);
    if (i === this.front()) this.router.navigate(['/cars', id]); else this.rot.set(-i * this.step());
  }
}