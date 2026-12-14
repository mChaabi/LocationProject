import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AgencyService } from '../../services/agency-service';
import { ContractService } from '../../services/contract-service';
import { saveBlob } from '../../shared/download';
import { whatsappLink } from '../../shared/whatsapp';
import { BookingStore } from './booking-store';

@Component({
  selector: 'app-step-confirm',
  standalone: true,
  imports: [RouterLink],
  template: ` <div class="done">
    <div class="confetti" aria-hidden="true">
      @for (c of confetti; track $index) {
      <i [style.left.%]="c.x" [style.background]="c.c" [style.animation-delay.s]="c.d"></i> }
    </div>
    <div class="check">
      <svg viewBox="0 0 52 52"><path d="M14 27l8 8 16-17" /></svg>
    </div>
    <h1>Dossier <em>transmis !</em></h1>
    <p class="lead">
      Merci ! L’agence vérifie votre dossier puis confirme votre réservation. Vous êtes prévenu dès
      que c’est fait.
    </p>

    @if (store.reservation(); as r) {
    <article class="card">
      <div class="photo">
        🚗 @if (r.carImage) {
        <img [src]="r.carImage" alt="" (error)="$any($event.target).remove()" /> }
      </div>
      <div class="info">
        <small>Réservation n°{{ r.id }}</small>
        <h2>{{ r.carName }}</h2>
        <div class="chips">
          <span>📅 {{ fmt(r.dateDebut) }} → {{ fmt(r.dateFin) }}</span
          >@if (r.extras) { <span>➕ {{ r.extras }}</span> }
        </div>
      </div>
      <div class="tot">
        <b>{{ eur(r.prixTotal) }}</b
        >@if (r.remise > 0) { <small>−{{ eur(r.remise) }} économisés</small> }
      </div>
    </article>

    <ol class="next">
      <li class="ok">
        <span>✓</span>
        <div>
          <b>Demande envoyée</b
          ><small>Votre dossier et votre contrat signé sont chez l’agence</small>
        </div>
      </li>
      <li>
        <span>2</span>
        <div>
          <b>Vérification par l’agence</b
          ><small>En général sous 24 h, nous vous prévenons par notification</small>
        </div>
      </li>
      <li>
        <span>3</span>
        <div>
          <b>Remise des clés</b
          ><small>Apportez votre permis, votre pièce d’identité et le dépôt de garantie</small>
        </div>
      </li>
    </ol>

    <div class="acts">
      <a routerLink="/mes-reservations" class="b main">Suivre ma réservation</a>
      <button type="button" class="b" [disabled]="busy()" (click)="contract(r)">
        {{ busy() ? 'Préparation…' : '📄 Contrat (PDF)' }}
      </button>
      <button type="button" class="b" (click)="ics(r)">📅 Calendrier</button>
      @if (wa(r); as w) {
      <a class="b wa" [href]="w" target="_blank" rel="noopener">💬 L’agence</a> }
      <a routerLink="/cars" class="b">Voir d’autres voitures</a>
    </div>
    }
  </div>`,
  styles: [
    `
      .done {
        position: relative;
        max-width: 680px;
        margin: 24px auto 40px;
        text-align: center;
      }
      .confetti {
        position: absolute;
        left: 0;
        right: 0;
        top: -10px;
        height: 0;
        pointer-events: none;
      }
      .confetti i {
        position: absolute;
        top: 0;
        width: 8px;
        height: 14px;
        border-radius: 2px;
        opacity: 0;
        animation: fall 2.6s ease-in 0.2s 1 both;
      }
      @keyframes fall {
        0% {
          opacity: 1;
          transform: translateY(0) rotate(0);
        }
        100% {
          opacity: 0;
          transform: translateY(340px) rotate(540deg);
        }
      }
      html[data-fx='lite'] .confetti {
        display: none;
      }
      .check {
        width: 96px;
        height: 96px;
        margin: 0 auto 20px;
        border-radius: 50%;
        background: linear-gradient(135deg, #10b981, #059669);
        animation: pop 0.6s var(--ease);
        box-shadow: 0 18px 40px rgba(16, 185, 129, 0.4);
      }
      .check svg {
        width: 100%;
        height: 100%;
      }
      .check path {
        fill: none;
        stroke: #fff;
        stroke-width: 4;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-dasharray: 50;
        stroke-dashoffset: 50;
        animation: draw 0.6s var(--ease) 0.4s forwards;
      }
      @keyframes draw {
        to {
          stroke-dashoffset: 0;
        }
      }
      @keyframes pop {
        0% {
          transform: scale(0.3);
        }
        60% {
          transform: scale(1.12);
        }
      }
      h1 {
        margin: 0 0 8px;
        font-size: clamp(1.9rem, 4vw, 2.6rem);
        animation: fadeUp 0.6s var(--ease) 0.2s backwards;
      }
      h1 em {
        color: var(--primary);
        font-style: normal;
      }
      .lead {
        max-width: 520px;
        margin: 0 auto 24px;
        color: var(--muted);
        line-height: 1.6;
        animation: fadeUp 0.6s var(--ease) 0.3s backwards;
      }
      .card {
        display: grid;
        grid-template-columns: 130px 1fr auto;
        gap: 16px;
        align-items: center;
        padding: 16px;
        text-align: left;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 24px;
        box-shadow: 0 24px 54px rgba(79, 70, 229, 0.13);
        animation: fadeUp 0.6s var(--ease) 0.4s backwards;
      }
      .photo {
        position: relative;
        height: 90px;
        display: grid;
        place-items: center;
        overflow: hidden;
        border-radius: 16px;
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        font-size: 1.8rem;
      }
      .photo img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .info small {
        color: var(--muted);
        font-weight: 600;
      }
      .info h2 {
        margin: 2px 0 8px;
        font-size: 1.25rem;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .chips span {
        padding: 5px 11px;
        border-radius: 99px;
        background: #f1f5f9;
        font: 600 0.74rem 'Inter';
      }
      .tot {
        text-align: right;
      }
      .tot b {
        display: block;
        font-size: 1.5rem;
        color: var(--primary);
      }
      .tot small {
        color: #047857;
        font-weight: 600;
      }
      .next {
        list-style: none;
        display: grid;
        gap: 10px;
        margin: 22px 0;
        padding: 0;
        text-align: left;
      }
      .next li {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 14px 16px;
        background: #f8fafc;
        border: 1px solid var(--line);
        border-radius: 18px;
        animation: fadeUp 0.5s var(--ease) 0.55s backwards;
      }
      .next span {
        width: 34px;
        height: 34px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: #e2e8f0;
        color: #475569;
        font: 700 0.85rem 'Inter';
      }
      .next li.ok span {
        background: #10b981;
        color: #fff;
      }
      .next small {
        display: block;
        color: var(--muted);
      }
      .acts {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
        animation: fadeUp 0.6s var(--ease) 0.7s backwards;
      }
      .b {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 13px 20px;
        border: 1.5px solid var(--line);
        border-radius: 14px;
        background: #fff;
        cursor: pointer;
        color: var(--ink);
        font: 600 0.88rem 'Inter';
        text-decoration: none;
        transition: transform 0.25s var(--ease), box-shadow 0.25s;
      }
      .b:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 12px 24px rgba(79, 70, 229, 0.14);
      }
      .b.main {
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        color: #fff;
        border-color: transparent;
      }
      .b.wa {
        background: linear-gradient(135deg, #25d366, #128c7e);
        color: #fff;
        border-color: transparent;
      }
      @media (max-width: 620px) {
        .card {
          grid-template-columns: 1fr;
        }
        .tot {
          text-align: left;
        }
      }
    `,
  ],
})
export class StepConfirmComponent implements OnInit, OnDestroy {
  readonly store = inject(BookingStore);
  private contracts = inject(ContractService);
  private agency = inject(AgencyService);
  busy = signal(false);
  confetti = Array.from({ length: 22 }, (_, i) => ({
    x: (i * 4.7 + 3) % 100,
    d: (i % 7) * 0.12,
    c: ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'][i % 5],
  }));

  ngOnInit() {
    this.agency.load();
  }
  ngOnDestroy() {
    this.store.reset();
  } // the journey is finished: clear the temporary state

  fmt(s: string) {
    return new Date(s + 'T00:00').toLocaleDateString('fr-FR');
  }
  eur(v: number) {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v ?? 0);
  }

  contract(r: any) {
    this.busy.set(true);
    this.contracts.pdf(r.id).subscribe({
      next: (b) => {
        saveBlob(b, `contrat-${r.id}.pdf`);
        this.busy.set(false);
      },
      error: () => this.busy.set(false),
    });
  }
  wa(r: any) {
    const a = this.agency.agency();
    return a?.phone
      ? whatsappLink(
          a.phone,
          a.countryCode ?? '',
          `Bonjour, je viens de réserver (n°${r.id}, ${r.carName}, du ${r.dateDebut} au ${r.dateFin}).`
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
}
