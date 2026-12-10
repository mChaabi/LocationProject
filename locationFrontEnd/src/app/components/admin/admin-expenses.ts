import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { CarService } from '../../services/car-service';
import { apiError } from '../../shared/api-error';
import { SpotDirective, TiltDirective } from '../../shared/cinematic';
import { CATS, CAT_KEYS } from '../../shared/expense-meta';
import { fmtDate, iso, money, num } from '../../shared/format';
import { Modal3dComponent, TabStageComponent } from '../../shared/ui3d';
import { Bars3dComponent } from '../../shared/bars3d';

interface ExpView {
  id: number;
  carId: string;
  car: string;
  category: string;
  amount: number;
  date: string;
  mileage: number | null;
  provider: string | null;
  notes: string | null;
  nextDueKm: number | null;
  nextDueDate: string | null;
}
interface ExpResult {
  items: ExpView[];
  totals: { total: number; count: number; byCategory: Record<string, number> };
}
interface DueItem {
  carId: string;
  car: string;
  category: string;
  level: 'LATE' | 'SOON';
  reason: string;
}

@Component({
  selector: 'app-admin-expenses',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TabStageComponent,
    Modal3dComponent,
    TiltDirective,
    SpotDirective,
    Bars3dComponent,
  ],
  template: ` <app-tab-stage
      icon="🔧"
      title="Dépenses et entretien"
      subtitle="Le coût de chaque voiture, et plus jamais un entretien oublié"
    >
      <button type="button" class="ui-btn" (click)="add()">＋ Nouvelle dépense</button>
    </app-tab-stage>

    <div class="tools">
      <div class="ui-seg" [style.--n]="3" [style.--idx]="idx()">
        <i></i>@for (p of periods; track p.k) {
        <button type="button" [class.on]="period() === p.k" (click)="period.set(p.k)">
          {{ p.l }}
        </button>
        }
      </div>
      <select class="ui-in car" [value]="carId()" (change)="carId.set($any($event.target).value)">
        <option value="">Toutes les voitures</option>
        @for (c of cars(); track c.id) {
        <option [value]="c.id">{{ c.marque }} {{ c.modele }}</option>
        }
      </select>
    </div>
    <div class="ui-chips cats">
      <button type="button" class="ui-chip" [class.on]="!cat()" (click)="cat.set('')">Toutes</button
      >@for (k of keys; track k) {
      <button type="button" class="ui-chip" [class.on]="cat() === k" (click)="cat.set(k)">
        {{ meta(k).icon }} {{ meta(k).label }}
      </button>
      }
    </div>

    <div class="kp">
      <article class="ui-card k" [appTilt]="6" appSpot>
        <small>Total</small><b>{{ money(data()?.totals?.total ?? 0) }}</b>
      </article>
      <article class="ui-card k" [appTilt]="6" appSpot>
        <small>Dépenses</small><b>{{ data()?.totals?.count ?? 0 }}</b>
      </article>
      <article class="ui-card k" [appTilt]="6" appSpot>
        <small>Entretiens à faire</small><b [class.red]="due().length">{{ due().length }}</b>
      </article>
    </div>

    <div class="cols">
      <section>
        @if (data(); as d) { @for (x of d.items; track x.id; let i = $index) {
        <div class="ui-row" [style.--i]="i">
          <span class="ci" [attr.data-c]="x.category">{{ meta(x.category).icon }}</span>
          <div class="grow">
            <b>{{ meta(x.category).label }} · {{ x.car }}</b
            ><small
              >{{ fd(x.date) }}@if (x.mileage) { · {{ num(x.mileage) }} km }@if (x.provider) { ·
              {{ x.provider }} }</small
            >
          </div>
          <strong>{{ money(x.amount) }}</strong>
          @if (delId() === x.id) {
          <button type="button" class="ui-btn red sm" (click)="remove(x)">Supprimer ?</button
          ><button type="button" class="ui-btn ghost sm" (click)="delId.set(null)">Non</button> }
          @else { <button type="button" class="ui-btn ghost sm" (click)="edit(x)">✏️</button
          ><button type="button" class="ui-btn ghost sm" (click)="delId.set(x.id)">🗑️</button> }
        </div>
        } @empty {
        <div class="ui-empty">
          <div>🧾</div>
          <p>Aucune dépense sur cette période.</p>
          <button type="button" class="ui-btn" (click)="add()">Saisir la première</button>
        </div>
        } } @else { @for (n of [1, 2, 3, 4]; track n) {
        <div class="skeleton" style="height:68px;margin-bottom:10px"></div>
        } }
      </section>

      <aside>
        <article class="ui-card side" appSpot>
          <h3>⏰ Entretiens à prévoir</h3>
          @for (d of due(); track d.carId + d.category; let i = $index) {
          <div class="due" [attr.data-l]="d.level" [style.--i]="i">
            <span>{{ meta(d.category).icon }}</span>
            <div>
              <b>{{ meta(d.category).label }} · {{ d.car }}</b
              ><small>{{ d.reason }}</small>
            </div>
            <em class="ui-pill" [attr.data-t]="d.level === 'LATE' ? 'red' : 'amber'">{{
              d.level === 'LATE' ? 'En retard' : 'Bientôt'
            }}</em>
          </div>
          } @empty {
          <p class="ok">✅ Tout est à jour.</p>
          }
        </article>
        <app-bars3d [items]="bars3()" [fmt]="money" />
      </aside>
    </div>

    @if (modal()) {
    <app-modal3d
      [title]="editId() ? 'Modifier la dépense' : 'Nouvelle dépense'"
      (closed)="modal.set(false)"
    >
      <form [formGroup]="form" (ngSubmit)="save()">
        <label class="ui-lbl"
          >Voiture<select
            class="ui-in"
            formControlName="carId"
            [class.bad]="form.controls.carId.touched && form.controls.carId.invalid"
          >
            <option value="">Choisir…</option>
            @for (c of cars(); track c.id) {
            <option [value]="c.id">{{ c.marque }} {{ c.modele }}</option>
            }
          </select></label
        >
        <p class="ui-lbl">Catégorie</p>
        <div class="ui-chips">
          @for (k of keys; track k) {
          <button
            type="button"
            class="ui-chip"
            [class.on]="form.value.category === k"
            (click)="form.patchValue({ category: k })"
          >
            {{ meta(k).icon }} {{ meta(k).label }}
          </button>
          }
        </div>
        <div class="ui-grid top">
          <label class="ui-lbl"
            >Montant (€)<input
              class="ui-in"
              type="number"
              min="0"
              step="0.01"
              formControlName="amount"
              [class.bad]="form.controls.amount.touched && form.controls.amount.invalid"
          /></label>
          <label class="ui-lbl"
            >Date<input class="ui-in" type="date" formControlName="date"
          /></label>
          <label class="ui-lbl"
            >Kilométrage<input class="ui-in" type="number" min="0" formControlName="mileage"
          /></label>
          <label class="ui-lbl"
            >Garage / fournisseur<input class="ui-in" formControlName="provider"
          /></label>
        </div>
        <p class="hint">
          Prochain entretien (facultatif) : l’alerte se déclenche 30 jours ou 1 000 km avant.
        </p>
        <div class="ui-grid">
          <label class="ui-lbl"
            >Prochain à (km)<input
              class="ui-in"
              type="number"
              min="0"
              formControlName="nextDueKm" /></label
          ><label class="ui-lbl"
            >ou avant le<input class="ui-in" type="date" formControlName="nextDueDate"
          /></label>
        </div>
        <label class="ui-lbl"
          >Notes<textarea
            class="ui-in"
            rows="2"
            formControlName="notes"
            maxlength="1000"
          ></textarea>
        </label>
        @if (error()) {
        <p class="ui-err">{{ error() }}</p>
        }
      </form>
      <div footer>
        <button type="button" class="ui-btn ghost" (click)="modal.set(false)">Annuler</button
        ><button type="button" class="ui-btn" [disabled]="busy()" (click)="save()">
          {{ busy() ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </div>
    </app-modal3d>
    }`,
  styles: [
    `
      .tools {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
        margin-bottom: 12px;
      }
      .car {
        width: auto;
        min-width: 210px;
      }
      .cats {
        margin-bottom: 18px;
      }
      .kp {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 14px;
        margin-bottom: 18px;
      }
      .k {
        display: grid;
        gap: 2px;
        padding: 18px;
      }
      .k small {
        color: var(--muted);
        font-weight: 600;
      }
      .k b {
        font-size: 1.7rem;
      }
      .k b.red {
        color: #dc2626;
      }
      .cols {
        display: grid;
        grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
        gap: 20px;
        align-items: start;
      }
      .ci {
        width: 46px;
        height: 46px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 15px;
        background: #eef2ff;
        font-size: 1.3rem;
        transition: transform 0.4s var(--ease);
      }
      .ui-row:hover .ci {
        transform: rotate(-10deg) scale(1.12);
      }
      .side {
        margin-bottom: 16px;
      }
      h3 {
        margin: 0 0 12px;
        font-size: 1rem;
      }
      .ok {
        margin: 0;
        color: #047857;
        font-weight: 600;
      }
      .muted {
        color: var(--muted);
      }
      .due {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px;
        margin-bottom: 8px;
        border-radius: 14px;
        background: #fffbeb;
        animation: fadeUp 0.4s var(--ease) backwards;
        animation-delay: calc(var(--i) * 60ms);
      }
      .due[data-l='LATE'] {
        background: #fef2f2;
      }
      .due > div {
        flex: 1;
        min-width: 0;
      }
      .due small {
        display: block;
        color: var(--muted);
      }
      .bar {
        display: grid;
        grid-template-columns: 116px 1fr auto;
        align-items: center;
        gap: 10px;
        padding: 6px 0;
        font-size: 0.8rem;
      }
      .tr {
        height: 9px;
        border-radius: 99px;
        background: #eef2ff;
        overflow: hidden;
      }
      .tr i {
        display: block;
        height: 100%;
        border-radius: 99px;
        background: linear-gradient(90deg, #6366f1, #a855f7);
        transform-origin: left;
        animation: fillx 1s var(--ease-cine) backwards;
        animation-delay: calc(var(--i) * 80ms);
      }
      @keyframes fillx {
        from {
          transform: scaleX(0);
        }
      }
      .hint {
        margin: 6px 0;
        color: var(--muted);
        font-size: 0.8rem;
      }
      form {
        display: grid;
        gap: 10px;
      }
      .top {
        margin-top: 6px;
      }
      @media (max-width: 1000px) {
        .cols {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ],
})
export class AdminExpensesComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private carSvc = inject(CarService);
  private api = environment.apiUrl + '/expenses';
  cars = this.carSvc.cars;
  money = money;
  fd = fmtDate;
  num = num;
  keys = CAT_KEYS;
  meta = (k: string) => CATS[k] ?? CATS['AUTRE'];

  periods = [
    { k: 30, l: '30 jours' },
    { k: 90, l: '3 mois' },
    { k: 365, l: '12 mois' },
  ];
  period = signal(90);
  carId = signal('');
  cat = signal('');
  idx = computed(() => this.periods.findIndex((p) => p.k === this.period()));
  data = signal<ExpResult | null>(null);
  due = signal<DueItem[]>([]);
  modal = signal(false);
  editId = signal<number | null>(null);
  busy = signal(false);
  error = signal('');
  delId = signal<number | null>(null);

  form = this.fb.group({
    carId: ['', Validators.required],
    category: ['VIDANGE', Validators.required],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    date: [iso(new Date()), Validators.required],
    mileage: [null as number | null],
    provider: [''],
    notes: [''],
    nextDueKm: [null as number | null],
    nextDueDate: [''],
  });

  bars = computed(() => {
    const e = Object.entries(this.data()?.totals.byCategory ?? {}).sort((a, b) => b[1] - a[1]),
      max = e[0]?.[1] || 1;
    return e.map(([k, v]) => ({ k, v, pct: Math.max(4, Math.round((100 * v) / max)) }));
  });

  constructor() {
    effect(() => {
      this.period();
      this.carId();
      this.cat();
      this.load();
    });
  }
  ngOnInit() {
    if (!this.cars().length) this.carSvc.getAllCars();
    this.loadDue();
  }

  load() {
    const params: Record<string, string> = {
      from: iso(new Date(Date.now() - this.period() * 864e5)),
      to: iso(new Date()),
    };
    if (this.carId()) params['carId'] = this.carId();
    if (this.cat()) params['category'] = this.cat();
    this.http
      .get<ExpResult>(this.api, { params })
      .subscribe({
        next: (d) => this.data.set(d),
        error: () => this.data.set({ items: [], totals: { total: 0, count: 0, byCategory: {} } }),
      });
  }
  loadDue() {
    this.http
      .get<DueItem[]>(`${this.api}/due`)
      .subscribe({ next: (l) => this.due.set(l), error: () => this.due.set([]) });
  }

  add() {
    this.editId.set(null);
    this.error.set('');
    this.form.reset({
      carId: this.carId(),
      category: this.cat() || 'VIDANGE',
      amount: null,
      date: iso(new Date()),
      mileage: null,
      provider: '',
      notes: '',
      nextDueKm: null,
      nextDueDate: '',
    });
    this.modal.set(true);
  }
  edit(x: ExpView) {
    this.editId.set(x.id);
    this.error.set('');
    this.form.reset({
      carId: x.carId,
      category: x.category,
      amount: x.amount,
      date: x.date,
      mileage: x.mileage,
      provider: x.provider ?? '',
      notes: x.notes ?? '',
      nextDueKm: x.nextDueKm,
      nextDueDate: x.nextDueDate ?? '',
    });
    this.modal.set(true);
  }

  private palette = [
    '#6366f1',
    '#10b981',
    '#f59e0b',
    '#ef4444',
    '#06b6d4',
    '#a855f7',
    '#ec4899',
    '#64748b',
    '#84cc16',
    '#f97316',
  ];
  bars3 = computed(() =>
    this.bars()
      .slice(0, 6)
      .map((b, i) => ({
        k: b.k,
        label: this.meta(b.k).label,
        icon: this.meta(b.k).icon,
        v: b.v,
        color: this.palette[i % this.palette.length],
      }))
  );
  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body = {
      ...v,
      provider: v.provider?.trim() || null,
      notes: v.notes?.trim() || null,
      nextDueDate: v.nextDueDate || null,
    };
    const id = this.editId();
    this.busy.set(true);
    this.error.set('');
    (id ? this.http.put(`${this.api}/${id}`, body) : this.http.post(this.api, body)).subscribe({
      next: () => {
        this.busy.set(false);
        this.modal.set(false);
        this.load();
        this.loadDue();
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(apiError(e, 'Enregistrement impossible'));
      },
    });
  }
  remove(x: ExpView) {
    this.http.delete(`${this.api}/${x.id}`).subscribe({
      next: () => {
        this.delId.set(null);
        this.load();
        this.loadDue();
      },
    });
  }
}
