import { Component, computed, inject, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Car } from '../../models/car';
import { CarService } from '../../services/car-service';
import { RevealDirective } from '../../shared/reveal';
import { BookingStore, iso } from './booking-store';

type Vm = { state: 'idle' | 'loading' | 'ready' | 'error'; cars: Car[] };

@Component({
  selector: 'app-step-car',
  standalone: true,
  imports: [RevealDirective],
  template: ` <header class="step-head">
      <span class="kicker">Étape 2</span>
      <h1>Choisissez votre <em>voiture disponible</em></h1>
      <p>Indiquez vos dates : seules les voitures réellement libres s’affichent.</p>
    </header>

    @if (store.reservation(); as r) {
      <div class="locked">
        <div class="ok">✓</div>
        <div class="grow">
          <b>{{ r.carName }}</b
          ><small>{{ r.dateDebut }} → {{ r.dateFin }} · réservation enregistrée</small>
        </div>
        @if (!store.signed()) {
          <button class="soft" (click)="edit()">Modifier ma sélection</button>
        }
        <button class="btn" (click)="completed.emit()">Continuer</button>
      </div>
      @if (error()) {
        <p class="err">{{ error() }}</p>
      }
    } @else {
      <div class="dates">
        <label
          >Départ<input
            type="date"
            [min]="today"
            [value]="store.debut()"
            (change)="setDebut($any($event.target).value)"
        /></label>
        <label
          >Retour<input
            type="date"
            [min]="minFin()"
            [value]="store.fin()"
            (change)="store.fin.set($any($event.target).value)"
        /></label>
        <div class="days">
          @if (days() >= 1) {
            @for (d of [days()]; track d) {
              <b class="pop">{{ d }}</b>
            }
            <span>jour(s)</span>
          } @else {
            <span>Choisissez vos dates</span>
          }
        </div>
      </div>

      @switch (vm().state) {
        @case ('idle') {
          <div class="empty">📅 Sélectionnez vos dates pour voir les voitures libres.</div>
        }
        @case ('loading') {
          <div class="grid">
            @for (n of [1, 2, 3]; track n) {
              <div class="sk"></div>
            }
          </div>
        }
        @case ('error') {
          <div class="empty">⚠️ Chargement impossible. Vérifiez votre connexion.</div>
        }
        @case ('ready') {
          @if (vm().cars.length === 0) {
            <div class="empty">😕 Aucune voiture libre pour ces dates. Essayez d’autres dates.</div>
          } @else {
            <div class="grid">
              @for (c of vm().cars; track c.id; let i = $index) {
                <article
                  class="car"
                  appReveal
                  [style.--i]="i"
                  [class.on]="c.id?.toString() === store.carId()"
                >
                  <div class="media">
                    <div class="ph">{{ c.marque[0] }}</div>
                    @if (c.imageUrL) {
                      <img
                        [src]="c.imageUrL"
                        [alt]="c.modele"
                        loading="lazy"
                        (error)="$any($event.target).remove()"
                      />
                    }
                    <span class="badge">Disponible</span>
                    @if (c.id?.toString() === store.carId()) {
                      <span class="sel">✓ Sélectionnée</span>
                    }
                  </div>
                  <div class="body">
                    <small>{{ c.marque }}</small>
                    <h3>{{ c.modele }}</h3>
                    <div class="chips">
                      <span>⚙️ {{ c.typeBoite }}</span
                      ><span>🎨 {{ c.couleur }}</span
                      ><span>📅 {{ c.annee }}</span>
                    </div>
                    <div class="foot">
                      <div>
                        <strong>{{ c.prixJournalier }}€<i>/jour</i></strong
                        ><small>≈ {{ c.prixJournalier * days() }}€ pour {{ days() }} j</small>
                      </div>
                      <button class="btn" (click)="choose(c)">
                        {{ c.id?.toString() === store.carId() ? 'Continuer' : 'Choisir' }}
                      </button>
                    </div>
                  </div>
                </article>
              }
            </div>
          }
        }
      }
    }`,
  styles: [
    `
      .grow {
        flex: 1;
        min-width: 0;
      }
      .err {
        color: var(--danger);
      }
      .locked small,
      .foot small {
        display: block;
        color: var(--muted);
        font-size: 0.75rem;
      }
      .locked {
        display: flex;
        align-items: center;
        gap: 16px;
        flex-wrap: wrap;
        padding: 20px;
        border-radius: 20px;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        animation: fadeUp 0.5s var(--ease) backwards;
      }
      .locked .ok {
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: #10b981;
        color: #fff;
        font-weight: 700;
        animation: pop 0.5s var(--ease);
      }
      .dates {
        display: grid;
        grid-template-columns: 1fr 1fr auto;
        gap: 14px;
        align-items: end;
        padding: 20px;
        margin-bottom: 26px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 20px;
        box-shadow: var(--shadow);
        animation: fadeUp 0.6s var(--ease) 0.05s backwards;
      }
      .dates label {
        display: grid;
        gap: 6px;
        font: 600 0.8rem 'Inter';
        color: var(--muted);
      }
      .dates input {
        padding: 14px;
        border: 2px solid var(--line);
        border-radius: 12px;
        font: inherit;
        color: var(--ink);
        transition: border 0.3s;
      }
      .dates input:focus {
        border-color: var(--primary);
        outline: 0;
      }
      .days {
        display: flex;
        align-items: baseline;
        gap: 6px;
        min-width: 110px;
        color: var(--muted);
      }
      .days b {
        font-size: 2rem;
        color: var(--primary);
      }
      .pop {
        animation: pop 0.45s var(--ease);
      }
      @keyframes pop {
        0% {
          transform: scale(0.5);
          opacity: 0;
        }
        60% {
          transform: scale(1.2);
        }
        100% {
          transform: none;
          opacity: 1;
        }
      }
      .empty {
        padding: 50px 20px;
        text-align: center;
        border-radius: 20px;
        background: var(--bg);
        color: var(--muted);
        border: 2px dashed var(--line);
        animation: fadeUp 0.5s var(--ease) backwards;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
        gap: 22px;
      }
      .sk {
        height: 340px;
        border-radius: 20px;
        background: linear-gradient(90deg, #eceef6 25%, #f6f7fb 50%, #eceef6 75%);
        background-size: 200% 100%;
        animation: sh 1.4s infinite;
      }
      @keyframes sh {
        to {
          background-position: -200% 0;
        }
      }
      .car {
        overflow: hidden;
        background: var(--card);
        border: 2px solid var(--line);
        border-radius: 20px;
        box-shadow: var(--shadow);
        transition:
          transform 0.45s var(--ease),
          box-shadow 0.45s var(--ease),
          border-color 0.3s;
      }
      @media (hover: hover) {
        .car:hover {
          transform: translateY(-8px);
          box-shadow: 0 26px 50px rgba(79, 70, 229, 0.18);
          border-color: #c7d2fe;
        }
        .car:hover img {
          transform: scale(1.08);
        }
      }
      .car.on {
        border-color: var(--primary);
        box-shadow: 0 18px 40px rgba(79, 70, 229, 0.25);
      }
      .media {
        position: relative;
        height: 170px;
        overflow: hidden;
      }
      .ph {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font: 800 3.4rem 'Inter';
        color: rgba(255, 255, 255, 0.9);
        background: linear-gradient(135deg, var(--primary), var(--primary-2));
      }
      .media img {
        position: relative;
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform 0.8s var(--ease);
      }
      .badge,
      .sel {
        position: absolute;
        top: 12px;
        padding: 5px 11px;
        border-radius: 99px;
        font: 600 0.72rem 'Inter';
        color: #fff;
        z-index: 2;
      }
      .badge {
        left: 12px;
        background: rgba(16, 185, 129, 0.92);
      }
      .sel {
        right: 12px;
        background: var(--primary);
        animation: pop 0.4s var(--ease);
      }
      .body {
        padding: 18px 20px 20px;
      }
      .body > small {
        color: var(--muted);
        text-transform: uppercase;
        letter-spacing: 0.08em;
        font-weight: 600;
        font-size: 0.7rem;
      }
      .body h3 {
        font-size: 1.25rem;
        margin: 2px 0 12px;
      }
      .chips {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .chips span {
        padding: 4px 10px;
        border-radius: 99px;
        background: var(--bg);
        font-size: 0.75rem;
        color: #475569;
      }
      .foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid var(--line);
      }
      .foot strong {
        font-size: 1.35rem;
      }
      .foot i {
        font: 500 0.75rem 'Inter';
        color: var(--muted);
      }
      .foot .btn {
        padding: 11px 20px;
      }
      @media (max-width: 640px) {
        .dates {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class StepCarComponent {
  readonly store = inject(BookingStore);
  private cars = inject(CarService);
  completed = output<void>();

  today = iso(new Date());
  error = signal('');
  minFin = computed(() => {
    const d = this.store.debut() ? new Date(this.store.debut() + 'T00:00') : new Date();
    d.setDate(d.getDate() + 1);
    return iso(d);
  });
  days = computed(() =>
    this.store.debut() && this.store.fin()
      ? Math.max(
          0,
          Math.round((+new Date(this.store.fin()) - +new Date(this.store.debut())) / 864e5),
        )
      : 0,
  );

  private range = computed(() => {
    const d = this.store.debut(),
      f = this.store.fin();
    return d && f && f > d ? { d, f } : null;
  });

  /** Reloaded whenever the dates change; a newer request cancels the older one */
  vm = toSignal(
    toObservable(this.range).pipe(
      switchMap((r) =>
        !r
          ? of<Vm>({ state: 'idle', cars: [] })
          : this.cars.getAvailable(r.d, r.f).pipe(
              map((cars): Vm => ({ state: 'ready', cars })),
              catchError(() => of<Vm>({ state: 'error', cars: [] })),
              startWith<Vm>({ state: 'loading', cars: [] }),
            ),
      ),
    ),
    { initialValue: { state: 'idle', cars: [] } as Vm },
  );

  setDebut(v: string) {
    this.store.debut.set(v);
    if (this.store.fin() <= v) this.store.fin.set('');
  }
  choose(c: Car) {
  if (c.id == null) return;
  this.store.carId.set(String(c.id));
  this.completed.emit();
}
  edit() {
    this.store.cancelReservation().subscribe({
      error: (e) =>
        this.error.set(typeof e.error === 'string' ? e.error : 'Modification impossible.'),
    });
  }
}
