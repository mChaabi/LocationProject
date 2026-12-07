import {
  Component,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { SpotlightDirective } from '../../../shared/spotlight';
import { BookingStore } from '../booking-store';
import { CarService } from '../../../services/car-service';
import { OptionService } from '../../../services/option';
import { PricingService } from '../../../services/pricing';
import { AgencyService } from '../../../services/agency-service';
import { ReservationService } from '../../../services/reservation-service';
import { AuthService } from '../../../services/auth-service';
import { ExtraOption } from '../../../models/ExtraOption';
import { fly } from '../../../shared/fly';
import { fr } from '../../../shared/equipment';
import { CarSheetService } from '../../../services/car-sheet-service';

@Component({
  selector: 'app-step-options',
  standalone: true,
  imports: [SpotlightDirective],
  templateUrl: './step-options.html',
  styleUrl: './step-options.css',
})
export class StepOptionsComponent implements OnInit {
  readonly store = inject(BookingStore);
  private cars = inject(CarService);
  private optService = inject(OptionService);
  private pricing = inject(PricingService);
  private agencySvc = inject(AgencyService);
  private api = inject(ReservationService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private sheets = inject(CarSheetService);
  fr = fr;
  insurances = computed(() =>
    this.options().filter(
      (o) => (o as { category?: string; type?: string }).category === 'INSURANCE'
    )
  );

  extrasList = computed(() =>
    this.options().filter(
      (o) => (o as { category?: string; type?: string }).category !== 'INSURANCE'
    )
  );
  franchiseOf(o: unknown): number | null {
    return (o as { franchise?: number | null }).franchise ?? null;
  }

  isRecommended(o: unknown): boolean {
    return Boolean((o as { recommended?: boolean }).recommended);
  }
  baseFranchise = signal<number | null>(null);
  chosenInsurance = computed(
    () => this.insurances().find((o) => this.store.extras().includes(o.id))?.id ?? null
  );

  /** one insurance at most: picking a pack replaces the previous one, null = base insurance */
  pickInsurance(o: ExtraOption | null, ev: Event) {
    const ids = this.insurances().map((i) => i.id);
    this.store.extras.update((l) => [...l.filter((x) => !ids.includes(x)), ...(o ? [o.id] : [])]);
    const target = this.totalEl()?.nativeElement;
    if (o && target) fly(ev.currentTarget as HTMLElement, target, `+${o.price}€/j`);
  }

  completed = output<void>();
  totalEl = viewChild<ElementRef<HTMLElement>>('totalEl');

  options = this.optService.options;
  optionsLoaded = this.optService.loaded;
  deposit = computed(() => this.agencySvc.agency()?.deposit ?? null);
  car = computed(() =>
    this.cars.cars().find((c) => c.id != null && String(c.id) === this.store.carId())
  );

  promoInput = signal('');
  sending = signal(false);
  error = signal('');
  shown = signal(0); // the total, animated

  promoMessage = computed(() => {
    const msg: Record<string, string> = {
      INVALID: 'Code inconnu',
      INACTIVE: 'Ce code n’est plus actif',
      EXPIRED: 'Ce code a expiré',
      EXHAUSTED: 'Ce code a atteint sa limite',
    };
    return msg[this.store.quote()?.promoStatus ?? ''] ?? '';
  });
  canContinue = computed(
    () =>
      !!this.car()?.disponible &&
      !!this.store.quote() &&
      (!this.store.promo() || this.store.quote()?.promoStatus === 'OK')
  );

  /** How close is the next long-stay discount? */
  durationHint = computed(() => {
    const days = this.store.quote()?.days ?? 0;
    const next = this.pricing.rules()?.duration.find((r) => r.threshold > days);
    return next
      ? {
          missing: next.threshold - days,
          rate: next.rate,
          pct: Math.round((100 * days) / next.threshold),
        }
      : null;
  });

  constructor() {
    effect(() => {
      const t = this.store.quote()?.total ?? 0;
      untracked(() => this.tween(t));
    });
  }

  ngOnInit() {
    this.optService.load();
    this.pricing.loadRules();
    this.agencySvc.load();
    if (!this.cars.cars().length) this.cars.getAllCars();
  }

  private tween(to: number) {
    const from = this.shown(),
      t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 550),
        e = 1 - Math.pow(1 - p, 3);
      this.shown.set(Math.round((from + (to - from) * e) * 100) / 100);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  toggle(o: ExtraOption, ev: Event) {
    const on = this.store.extras().includes(o.id);
    this.store.extras.update((l) => (on ? l.filter((x) => x !== o.id) : [...l, o.id]));
    const target = this.totalEl()?.nativeElement;
    if (!on && target) fly(ev.currentTarget as HTMLElement, target, `+${o.price}€/j`);
  }
  applyPromo() {
    this.store.promo.set(this.promoInput().trim().toUpperCase());
  }
  clearPromo() {
    this.store.promo.set('');
    this.promoInput.set('');
  }
  changeCar() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { etape: 'car' },
      queryParamsHandling: 'merge',
    });
  }

  submit() {
    const user = this.auth.currentUser();
    if (!user || !this.canContinue()) return;
    this.sending.set(true);
    this.error.set('');
    this.api
      .createReservation({
        carId: this.store.carId(),
        userId: String(user.id),
        dateDebut: this.store.debut(),
        dateFin: this.store.fin(),
        optionIds: this.store.extras(),
        promoCode: this.store.promo() || null,
      })
      .subscribe({
        next: (res) => {
          this.store.reservation.set(res.data);
          this.sending.set(false);
          this.completed.emit();
        },
        error: (e) => {
          this.error.set(typeof e.error === 'string' ? e.error : 'Réservation impossible.');
          this.sending.set(false);
        },
      });
  }

  edit() {
    this.store.cancelReservation().subscribe({
      error: (e) =>
        this.error.set(typeof e.error === 'string' ? e.error : 'Modification impossible.'),
    });
  }
}
