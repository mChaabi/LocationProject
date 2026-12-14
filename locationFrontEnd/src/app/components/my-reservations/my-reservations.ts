import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AgencyService } from '../../services/agency-service';
import { AuthService } from '../../services/auth-service';
import { ContractService } from '../../services/contract-service';
import { ReservationService } from '../../services/reservation-service';
import { apiError } from '../../shared/api-error';
import { saveBlob } from '../../shared/download';
import { PageHeroComponent } from '../../shared/page-hero';
import { whatsappLink } from '../../shared/whatsapp';

type Filter = 'all' | 'en_attente' | 'confirmee' | 'annulee';
interface Loyalty {
  tier: string;
  rate: number;
  progress: number;
  nextTier: string | null;
  toNext: number;
  nextRate: number;
  rentals: number;
}

@Component({
  selector: 'app-my-reservations',
  standalone: true,
  imports: [RouterLink, PageHeroComponent],
  templateUrl: './my-reservations.html',
  styleUrl: './my-reservations.css',
})
export class MyReservationsComponent implements OnInit {
  private api = inject(ReservationService);
  private contracts = inject(ContractService);
  private agency = inject(AgencyService);
  private user = inject(AuthService).currentUser;
  private today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

  list = signal<any[] | null>(null); // null = loading
  loyalty = signal<Loyalty | null>(null);
  filter = signal<Filter>('all');
  confirming = signal<number | null>(null);
  busy = signal<number | null>(null);
  error = signal('');

  steps = ['Demande envoyée', 'Confirmée par l’agence', 'Terminée'];
  tabs: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Toutes' },
    { key: 'en_attente', label: 'En attente' },
    { key: 'confirmee', label: 'Confirmées' },
    { key: 'annulee', label: 'Annulées' },
  ];

  counts = computed<Record<Filter, number>>(() => {
    const l = this.list() ?? [],
      n = (s: string) => l.filter((r) => r.statut === s).length;
    return {
      all: l.length,
      en_attente: n('en_attente'),
      confirmee: n('confirmee'),
      annulee: n('annulee'),
    };
  });
  activeIdx = computed(() => this.tabs.findIndex((t) => t.key === this.filter()));
  visible = computed(() => {
    const l = this.list() ?? [];
    return this.filter() === 'all' ? l : l.filter((r) => r.statut === this.filter());
  });
  next = computed(
    () =>
      (this.list() ?? [])
        .filter((r) => r.statut === 'confirmee' && r.dateFin >= this.today)
        .sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))[0] ?? null
  );
  savings = computed(() =>
    Math.round(
      (this.list() ?? [])
        .filter((r) => r.statut !== 'annulee')
        .reduce((s, r) => s + (r.remise ?? 0), 0)
    )
  );

  ngOnInit() {
    const uid = String(this.user()!.id);
    this.agency.load();
    this.api.getUserReservations(uid).subscribe({
      next: (l) => this.list.set([...l].sort((a, b) => b.id - a.id)),
      error: () => this.list.set([]),
    });
    this.api.loyalty(uid).subscribe((l) => this.loyalty.set(l));
  }

  private diff(a: string, b: string) {
    return Math.round((+new Date(a + 'T00:00') - +new Date(b + 'T00:00')) / 864e5);
  }
  days(r: any) {
    return Math.max(1, this.diff(r.dateFin, r.dateDebut));
  }
  fmt(s: string) {
    return new Date(s + 'T00:00').toLocaleDateString('fr-FR');
  }
  longDate(s: string) {
    return new Date(s + 'T00:00').toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }
  eur(v: number) {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v ?? 0);
  }

  /** 1 = sent, 2 = confirmed, 3 = finished, -1 = cancelled */
  step(r: any): number {
    if (r.statut === 'annulee') return -1;
    if (r.statut === 'en_attente') return 1;
    return r.dateFin < this.today ? 3 : 2;
  }
  progress(r: any) {
    return (Math.max(this.step(r), 1) - 1) / 2;
  }
  canCancel(r: any) {
    return r.statut !== 'annulee' && r.dateDebut > this.today;
  }

  status(r: any): { key: string; label: string } {
    const s = this.step(r);
    return s === -1
      ? { key: 'cancel', label: 'Annulée' }
      : s === 1
      ? { key: 'wait', label: 'En attente' }
      : s === 3
      ? { key: 'done', label: 'Terminée' }
      : { key: 'ok', label: 'Acceptée' };
  }
  when(r: any): string {
    if (r.statut === 'annulee') return 'Annulée';
    const toStart = this.diff(r.dateDebut, this.today),
      toEnd = this.diff(r.dateFin, this.today);
    if (toEnd < 0) return 'Terminée';
    if (toStart > 0) return toStart === 1 ? 'Demain' : `Dans ${toStart} jours`;
    return 'En cours';
  }
  countdown(r: any) {
    const d = this.diff(r.dateDebut, this.today);
    return d > 0 ? `J-${d}` : 'En cours';
  }
  hint(r: any): string {
    if (r.statut === 'annulee') return 'Cette réservation a été annulée.';
    if (r.statut === 'en_attente')
      return 'L’agence vérifie votre dossier : vous serez prévenu dès l’acceptation.';
    if (r.dateFin < this.today) return 'Location terminée. Merci d’avoir roulé avec AutoDrive !';
    return r.dateDebut > this.today
      ? `Réservation acceptée ✅ Rendez-vous le ${this.fmt(
          r.dateDebut
        )} avec votre permis et votre pièce d’identité.`
      : `Location en cours. Retour prévu le ${this.fmt(r.dateFin)}.`;
  }

  contract(r: any) {
    this.busy.set(r.id);
    this.error.set('');
    this.contracts.pdf(r.id).subscribe({
      next: (b) => {
        saveBlob(b, `contrat-${r.id}.pdf`);
        this.busy.set(null);
      },
      error: () => this.busy.set(null),
    });
  }
  cancel(r: any) {
    this.error.set('');
    this.api.cancel(r.id, String(this.user()!.id)).subscribe({
      next: (u) => {
        this.list.update((l) => l!.map((x) => (x.id === u.id ? u : x)));
        this.confirming.set(null);
      },
      error: (e) => this.error.set(apiError(e, 'Annulation impossible')),
    });
  }

  wa(r: any) {
    const a = this.agency.agency();
    return a?.phone
      ? whatsappLink(
          a.phone,
          a.countryCode ?? '',
          `Bonjour, je vous écris au sujet de ma réservation n°${r.id} (${r.carName}, du ${r.dateDebut} au ${r.dateFin}).`
        )
      : null;
  }
  ics(r: any) {
    const d = (s: string) => s.replace(/-/g, '');
    const x = new Date(r.dateFin + 'T00:00');
    x.setDate(x.getDate() + 1);
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AutoDrive//FR',
      'BEGIN:VEVENT',
      `UID:res-${r.id}@autodrive`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${d(r.dateDebut)}`,
      `DTEND;VALUE=DATE:${d(x.toISOString().slice(0, 10))}`,
      `SUMMARY:Location ${r.carName}`,
      `DESCRIPTION:Réservation n°${r.id} chez AutoDrive`,
      'END:VEVENT',
      'END:VCALENDAR',
    ];
    saveBlob(
      new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }),
      `location-${r.id}.ics`
    );
  }
  rebook(r: any) {
    return r.carId ? ['/cars', r.carId] : ['/cars'];
  }
}
