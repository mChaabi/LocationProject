import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { AuthService } from '../../services/auth-service';
import { ContractService } from '../../services/contract-service';
import { MediaService } from '../../services/media-service';
import { ReservationService } from '../../services/reservation-service';
import { MediaItem } from '../../models/media';

export type StepKey = 'account' | 'car' | 'options' | 'contract' | 'confirm' | 'documents';
export interface StepDef {
  key: StepKey;
  label: string;
  hint: string;
  icon: string;
}

export const STEPS: StepDef[] = [
  {
    key: 'account',
    label: 'Compte & dossier',
    hint: 'Inscription, informations, documents',
    icon: '👤',
  },
  { key: 'car', label: 'Voiture disponible', hint: 'Dates et choix de la voiture', icon: '🚗' },
  { key: 'options', label: 'Options & garantie', hint: 'Options, remises, prix', icon: '🧾' },
  { key: 'contract', label: 'Contrat', hint: 'Lecture et signature', icon: '✍️' },
  { key: 'confirm', label: 'Confirmation', hint: 'Dossier transmis', icon: '🎉' },
];

export const iso = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

@Injectable({ providedIn: 'root' })
export class BookingStore {
  private auth = inject(AuthService);
  private api = inject(ReservationService);
  private media = inject(MediaService);
  private contracts = inject(ContractService);

  readonly steps = STEPS;
  private readonly flow = STEPS.map((s) => s.key);

  carId = signal('');
  debut = signal('');
  fin = signal('');
  extras = signal<number[]>([]);
  promo = signal('');
  reservation = signal<any>(null);
  docs = signal<MediaItem[]>([]);
  signed = signal(false);

  /** Price computed by the backend whenever dates, options, promo or user change */
  quote = toSignal(
    toObservable(
      computed(() => ({
        id: this.carId(),
        d: this.debut(),
        f: this.fin(),
        ids: this.extras(),
        promo: this.promo(),
        uid: this.auth.currentUser()?.id,
      }))
    ).pipe(
      debounceTime(250),
      switchMap((p) =>
        p.id && p.d && p.f && p.f > p.d
          ? this.api
              .quote(
                p.id,
                p.d,
                p.f,
                p.ids,
                p.uid != null ? String(p.uid) : undefined,
                p.promo || undefined
              )
              .pipe(catchError(() => of(null)))
          : of(null)
      )
    ),
    { initialValue: null }
  );

  profileComplete = computed(() => {
    const u = this.auth.currentUser();
    return !!(u?.adresse && u?.numeroPermis && u?.dateNaissance);
  });
  docsComplete = computed(() =>
    ['LICENSE', 'ID_CARD'].every((k) =>
      this.docs().some((d) => d.kind === k && d.review !== 'REJECTED')
    )
  );

  done = computed<Record<StepKey, boolean>>(() => ({
    account: !!this.auth.currentUser() && this.profileComplete() && this.docsComplete(),
    car: !!this.carId() && !!this.debut() && !!this.fin() && this.fin() > this.debut(),
    options: !!this.reservation(),
    contract: this.signed(),
    confirm: false,
    documents: this.docsComplete(),
  }));

  constructor() {
    effect(() => {
      // keep the journey after a page refresh
      const data = {
        carId: this.carId(),
        debut: this.debut(),
        fin: this.fin(),
        extras: this.extras(),
        promo: this.promo(),
        reservation: this.reservation(),
      };
      if (typeof sessionStorage !== 'undefined')
        sessionStorage.setItem('booking', JSON.stringify(data));
    });
    effect(() => {
      // is the contract of this reservation already signed?
      const r = this.reservation();
      if (!r) {
        this.signed.set(false);
        return;
      }
      this.contracts
        .view(r.id)
        .subscribe({ next: (v) => this.signed.set(v.signed), error: () => this.signed.set(false) });
    });
  }

  /** Called when the journey opens: resume a saved reservation, otherwise use the car and dates of the link */
  start(preset: { carId: string | null; debut: string | null; fin: string | null }) {
    let saved: any = {};
    try {
      saved = JSON.parse(sessionStorage.getItem('booking') ?? '{}');
    } catch {
      /* no storage */
    }
    const resume = !!saved.reservation;
    this.carId.set(resume ? saved.carId : preset.carId ?? saved.carId ?? '');
    this.debut.set(resume ? saved.debut : preset.debut ?? saved.debut ?? '');
    this.fin.set(resume ? saved.fin : preset.fin ?? saved.fin ?? '');
    this.extras.set(saved.extras ?? []);
    this.promo.set(saved.promo ?? '');
    this.reservation.set(saved.reservation ?? null);
  }

  reset() {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('booking');
    this.carId.set('');
    this.debut.set('');
    this.fin.set('');
    this.extras.set([]);
    this.promo.set('');
    this.reservation.set(null);
    this.signed.set(false);
  }

  /** Lets the client change the selection (only before the contract is signed) */
  cancelReservation() {
    const r = this.reservation();
    return this.api.cancel(r.id, String(this.auth.currentUser()!.id)).pipe(
      tap(() => {
        this.reservation.set(null);
        this.signed.set(false);
      })
    );
  }

  loadDocs(userId: string) {
    this.media
      .list('USER', userId)
      .subscribe({ next: (l) => this.docs.set(l), error: () => this.docs.set([]) });
  }

  unlocked(key: StepKey) {
    const i = this.flow.indexOf(key),
      d = this.done();
    return i >= 0 && this.flow.slice(0, i).every((k) => d[k]);
  }
  firstOpen(): StepKey {
    const d = this.done();
    return this.flow.find((k) => k !== 'confirm' && !d[k]) ?? 'confirm';
  }
  nextOf(key: StepKey): StepKey {
    return this.flow[Math.min(this.flow.indexOf(key) + 1, this.flow.length - 1)];
  }
}
