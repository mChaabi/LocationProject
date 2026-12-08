import { Component, computed, effect, inject, input, model, signal } from '@angular/core';
import { CarService } from '../services/car-service';

interface Cell {
  iso: string;
  day: number;
  past: boolean;
  booked: boolean;
  beyond: boolean;
  disabled: boolean;
  today: boolean;
  s: boolean;
  e: boolean;
  mid: boolean;
  pv: boolean;
  hint: string;
}
interface Grid {
  key: string;
  title: string;
  cells: (Cell | null)[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => new Date(s + 'T00:00:00');
const diff = (a: string, b: string) => Math.round((+parse(b) - +parse(a)) / 864e5);
const monthStart = (d: Date) => toIso(new Date(d.getFullYear(), d.getMonth(), 1));
const addMonths = (s: string, n: number) => {
  const d = parse(s);
  return toIso(new Date(d.getFullYear(), d.getMonth() + n, 1));
};
const MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

@Component({
  selector: 'app-range-calendar',
  standalone: true,
  template: ` <div class="cal">
    <header class="top">
      <button
        type="button"
        class="nav"
        [disabled]="!canPrev()"
        (click)="go(-1)"
        aria-label="Mois précédent"
      >
        ‹
      </button>
      <div class="titles">
        @for (g of grids(); track g.key) {
        <h4>{{ g.title }}</h4>
        }
      </div>
      <button type="button" class="nav" (click)="go(1)" aria-label="Mois suivant">›</button>
    </header>

    <div class="months" (mouseleave)="hover.set('')">
      @for (g of grids(); track g.key) {
      <div class="month">
        <div class="dow">
          @for (d of dows; track $index) { <span>{{ d }}</span> }
        </div>
        <div class="days">
          @for (c of g.cells; track $index) { @if (c) {
          <button
            type="button"
            class="day"
            [class.past]="c.past"
            [class.booked]="c.booked"
            [class.beyond]="c.beyond"
            [class.today]="c.today"
            [class.s]="c.s"
            [class.e]="c.e"
            [class.mid]="c.mid"
            [class.pv]="c.pv"
            [disabled]="c.disabled"
            [attr.title]="c.hint || null"
            (click)="pick(c)"
            (mouseenter)="hover.set(c.iso)"
          >
            {{ c.day }}
          </button>
          } @else { <i></i> } }
        </div>
      </div>
      }
    </div>

    <footer class="foot">
      <div class="sum" [class.on]="shown() > 0">
        @if (shown() > 0) {
        <b>{{ shown() }}</b> jour(s) · {{ fmt(start()) }} → {{ end() ? fmt(end()) : '…' }} @if
        (total() !== null) { <strong>≈ {{ total() }} €</strong> } } @else {
        {{ start() ? 'Choisissez la date de retour' : 'Choisissez la date de départ' }} }
      </div>
      <div class="legend">
        <span><i class="d free"></i>Libre</span><span><i class="d bk"></i>Réservé</span
        ><span><i class="d sel"></i>Votre séjour</span> @if (limitText()) {
        <span><i class="d lim"></i>Assurance jusqu’au {{ limitText() }}</span> }
      </div>
      @if (start()) { <button type="button" class="clear" (click)="clear()">Effacer</button> }
    </footer>
  </div>`,
  styles: [
    `
      .cal {
        padding: 18px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 20px;
        box-shadow: var(--shadow);
        animation: fadeUp 0.6s var(--ease) backwards;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 12px;
      }
      .titles {
        flex: 1;
        display: flex;
        justify-content: space-around;
        gap: 16px;
      }
      h4 {
        margin: 0;
        font-size: 1rem;
      }
      .nav {
        width: 38px;
        height: 38px;
        border: 0;
        border-radius: 50%;
        background: #f1f5f9;
        cursor: pointer;
        font-size: 1.3rem;
        transition: transform 0.3s var(--ease), background 0.3s;
      }
      .nav:hover:not(:disabled) {
        background: #e0e7ff;
        transform: scale(1.12);
      }
      .nav:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
      .months {
        display: flex;
        gap: 26px;
      }
      .month {
        flex: 1;
        min-width: 0;
        animation: fadeUp 0.45s var(--ease) backwards;
      }
      .dow,
      .days {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
      }
      .dow span {
        padding: 6px 0;
        text-align: center;
        color: var(--muted);
        font: 700 0.68rem 'Inter';
      }
      .days {
        row-gap: 4px;
      }
      .day {
        position: relative;
        aspect-ratio: 1;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--ink);
        cursor: pointer;
        font: 600 0.85rem 'Inter';
        transition: transform 0.25s var(--ease), background 0.25s, color 0.25s;
      }
      .day:not(:disabled):hover {
        background: #e0e7ff;
        transform: scale(1.14);
        z-index: 1;
      }
      .day:active:not(:disabled) {
        transform: scale(0.94);
      }
      .day.today::after {
        content: '';
        position: absolute;
        bottom: 5px;
        left: 50%;
        width: 4px;
        height: 4px;
        margin-left: -2px;
        border-radius: 50%;
        background: var(--primary);
      }
      .day.past {
        color: #cbd5e1;
      }
      .day.beyond {
        opacity: 0.3;
      }
      .day:disabled {
        cursor: not-allowed;
      }
      .day.booked {
        color: #94a3b8;
        text-decoration: line-through;
        background: repeating-linear-gradient(45deg, #f1f5f9 0 4px, #e2e8f0 4px 8px);
      }
      .day.mid,
      .day.pv {
        border-radius: 0;
        background: #eef2ff;
        color: #3730a3;
      }
      .day.s,
      .day.e {
        color: #fff;
        background: linear-gradient(135deg, #6366f1, #a855f7);
        box-shadow: 0 8px 18px rgba(99, 102, 241, 0.45);
        animation: pick 0.4s var(--ease);
      }
      .foot {
        display: grid;
        gap: 10px;
        margin-top: 14px;
        padding-top: 14px;
        border-top: 1px dashed var(--line);
      }
      .sum {
        color: var(--muted);
        font-size: 0.9rem;
        transition: color 0.3s;
      }
      .sum.on {
        color: var(--ink);
      }
      .sum b {
        color: var(--primary);
        font-size: 1.2rem;
      }
      .sum strong {
        margin-left: 8px;
        padding: 3px 10px;
        border-radius: 99px;
        background: #eef2ff;
        color: #3730a3;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 14px;
        color: var(--muted);
        font-size: 0.72rem;
      }
      .legend span {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .d {
        width: 12px;
        height: 12px;
        border-radius: 4px;
      }
      .d.free {
        background: #fff;
        border: 1.5px solid var(--line);
      }
      .d.bk {
        background: repeating-linear-gradient(45deg, #f1f5f9 0 3px, #cbd5e1 3px 6px);
      }
      .d.sel {
        background: linear-gradient(135deg, #6366f1, #a855f7);
      }
      .d.lim {
        background: #fbbf24;
      }
      .clear {
        justify-self: start;
        padding: 7px 14px;
        border: 0;
        border-radius: 99px;
        background: #f1f5f9;
        cursor: pointer;
        font: 600 0.78rem 'Inter';
        transition: background 0.25s;
      }
      .clear:hover {
        background: #fee2e2;
        color: #b91c1c;
      }
      @keyframes pick {
        0% {
          transform: scale(0.6);
        }
        60% {
          transform: scale(1.18);
        }
      }
      @media (max-width: 700px) {
        .months {
          gap: 0;
        }
        .month:nth-child(2) {
          display: none;
        }
        .titles h4:nth-child(2) {
          display: none;
        }
      }
    `,
  ],
})
export class RangeCalendarComponent {
  carId = input<string | null>(null);
  pricePerDay = input<number | null>(null);
  compact = input(false);
  start = model('');
  end = model('');

  private cars = inject(CarService);
  readonly dows = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  readonly today = toIso(new Date());
  av = signal<{ booked: { start: string; end: string }[]; insuranceUntil: string | null } | null>(
    null
  );
  view = signal(monthStart(new Date()));
  hover = signal('');
  private carService = inject(CarService);
  private limit = computed(() => this.av()?.insuranceUntil ?? null);
  limitText = computed(() => {
    const l = this.limit();
    return l ? this.fmt(l) : '';
  });

  constructor() {
    effect(() => {
      const id = this.carId();
      if (!id) {
        this.av.set(null);
        return;
      }
      this.cars
        .availability(id)
        .subscribe({ next: (a) => this.av.set(a), error: () => this.av.set(null) });
    });
  }

  /** the latest day we may return: next booking start or the insurance end */
  private maxEnd(s: string): string | null {
    let m = this.limit();
    for (const b of this.av()?.booked ?? [])
      if (b.start > s && (m === null || b.start < m)) m = b.start;
    return m;
  }
  private canStart(iso: string): boolean {
    const lim = this.limit();
    if (iso < this.today) return false;
    if (this.av()?.booked.some((b) => b.start <= iso && iso < b.end)) return false;
    return lim === null || iso < lim;
  }
  private canEnd(iso: string, s: string): boolean {
    if (iso <= s) return false;
    const m = this.maxEnd(s);
    return m === null || iso <= m;
  }

  private cell(iso: string, day: number): Cell {
    const a = this.av(),
      s = this.start(),
      e = this.end(),
      h = this.hover(),
      lim = this.limit(),
      selecting = !!s && !e;
    const booked = !!a?.booked.some((b) => b.start <= iso && iso < b.end);
    const beyond = lim !== null && iso > lim;
    const ok = selecting ? this.canStart(iso) || this.canEnd(iso, s) : this.canStart(iso);
    const pvOk = selecting && !!h && this.canEnd(h, s);
    return {
      iso,
      day,
      past: iso < this.today,
      booked,
      beyond,
      disabled: !ok,
      today: iso === this.today,
      s: iso === s,
      e: iso === e,
      mid: !!s && !!e && iso > s && iso < e,
      pv: pvOk && iso > s && iso <= h,
      hint: booked ? 'Déjà réservé' : beyond ? `Assurance valable jusqu’au ${this.fmt(lim!)}` : '',
    };
  }

  grids = computed<Grid[]>(() => {
    const first = this.view();
    return (this.compact() ? [first] : [first, addMonths(first, 1)]).map((m) => {
      const d = parse(m),
        lead = (d.getDay() + 6) % 7,
        n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      const cells: (Cell | null)[] = Array(lead).fill(null);
      for (let i = 1; i <= n; i++)
        cells.push(this.cell(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(i)}`, i));
      return { key: m, title: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, cells };
    });
  });

  canPrev = computed(() => this.view() > monthStart(new Date()));
  nights = computed(() => (this.start() && this.end() ? diff(this.start(), this.end()) : 0));
  previewNights = computed(() => {
    const s = this.start(),
      h = this.hover();
    return s && !this.end() && h && this.canEnd(h, s) ? diff(s, h) : 0;
  });
  shown = computed(() => this.nights() || this.previewNights());
  total = computed(() => {
    const p = this.pricePerDay();
    return p ? Math.round(this.shown() * p * 100) / 100 : null;
  });

  go(n: number) {
    this.view.set(addMonths(this.view(), n));
  }
  fmt(iso: string) {
    return iso ? parse(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
  }
  clear() {
    this.start.set('');
    this.end.set('');
    this.hover.set('');
  }
  pick(c: Cell) {
    if (c.disabled) return;
    const s = this.start(),
      e = this.end();
    if (!s || e || c.iso <= s) {
      this.start.set(c.iso);
      this.end.set('');
      this.hover.set('');
    } else this.end.set(c.iso);
  }
}
