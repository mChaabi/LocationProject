import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { ClientDocsComponent } from '../../../shared/client-docs';
import { ContractSignComponent } from '../../../shared/contract-sign/contract-sign';
import { InspectionEditorComponent } from '../../../shared/inspection-editor/inspection-editor';
import { UserService } from '../../../services/user-service';
import { ReservationService } from '../../../services/reservation-service';
import { AgencyService } from '../../../services/agency-service';
import { User } from '../../../models/user';
import { MediaItem } from '../../../models/media';
import { environment } from '../../../../environments/environment.development';
import { whatsappLink } from '../../../shared/whatsapp';
import { WhatsappBarComponent } from '../../../shared/whatsapp-bar';
import { ContractSendComponent } from '../../../shared/contract-send';
import { PortalDirective } from '../../../shared/portal';

@Component({
  selector: 'app-reservation-file',
  standalone: true,
  hostDirectives: [PortalDirective],
  imports: [
    ClientDocsComponent,
    ContractSignComponent,
    InspectionEditorComponent,
    WhatsappBarComponent,
    ContractSendComponent,
  ],
  template: ` @let r = reservation();
    <div class="drawer-overlay" (click)="closed.emit()">
      <aside
        class="drawer"
        [class.wide]="tab() === 'inspection'"
        (click)="$event.stopPropagation()"
      >
        <header class="dhead">
          <div>
            <b>{{ r.carName }}</b
            ><br /><small
              >{{ r.dateDebut }} → {{ r.dateFin }} · {{ price().days }} jour(s) · n°{{
                r.id
              }}</small
            >
          </div>
          <span [class]="'st ' + status()">{{ statusLabel() }}</span>
          <button class="x" (click)="closed.emit()" aria-label="Fermer">✕</button>
        </header>
        <app-whatsapp-bar
          [reservation]="reservation()"
          [client]="client()"
          [agency]="agency()"
          [stateLink]="stateLink()"
        />

        <nav class="tabs">
          @for (t of tabs; track t.key) {
          <button [class.on]="tab() === t.key" (click)="tab.set(t.key)">{{ t.label }}</button> }
        </nav>

        <div class="dbody">
          @switch (tab()) { @case ('client') { @if (client(); as c) {
          <div class="panel who">
            <span class="avatar">{{ (c.prenom[0] + c.nom[0]).toUpperCase() }}</span>
            <div>
              <b>{{ c.prenom }} {{ c.nom }}</b
              ><br /><small>{{ c.email }} · 📞 {{ c.telephone }}</small
              >@if (c.adresse) { <br /><small>📍 {{ c.adresse }}</small> }
            </div>
          </div>
          }
          <div class="banner" [class.ok]="licenseOk()">
            {{
              licenseOk()
                ? '✅ Permis vérifié : prêt pour la remise des clés'
                : '⚠️ Permis non vérifié : ouvrez-le (👁) puis validez ou refusez'
            }}
          </div>
          <app-client-docs [userId]="r.userId" mode="admin" (itemsChange)="docs.set($event)" />
          } @case ('price') {
          <div class="panel">
            <div class="line">
              <span>Sous-total ({{ price().days }} j)</span><b>{{ price().subtotal }}€</b>
            </div>
            @if (price().discount > 0) {
            <div class="line disc">
              <span>Remises@if (r.promoCode) { · 🏷️ {{ r.promoCode }} }</span
              ><b>−{{ price().discount }}€</b>
            </div>
            } @if (r.extras) {
            <div class="line">
              <span>Options</span><b class="opt">{{ r.extras }}</b>
            </div>
            }
            <div class="line total">
              <span>Total à payer</span><b>{{ price().total }}€</b>
            </div>
          </div>
          } @case ('contract') {
          <app-contract-sign [reservationId]="r.id" [userId]="r.userId" [shareable]="true" /> }
          @case ('inspection') {
          <app-inspection-editor [reservationId]="r.id" (finalized)="stateToken.set($event)" /> }
          @case ('comm') {
          <div class="comm">
            <article class="card" [class.pulse]="pulse()">
              <div class="ic wa">💬</div>
              <div class="grow">
                <b>Acceptation de la réservation</b
                ><small>WhatsApp · {{ client()?.telephone || 'téléphone manquant' }}</small>
                <div class="bubble">{{ acceptText() }}</div>
              </div>
              @if (acceptHref(); as h) {
              <a class="go" [href]="h" target="_blank" rel="noopener">Ouvrir WhatsApp</a> }
            </article>
            <article class="card">
              <div class="ic wa">📹</div>
              <div class="grow">
                <b>État du véhicule (photos et vidéo)</b
                ><small>WhatsApp · lien sécurisé sans connexion</small> @if (stateLink()) {
                <div class="bubble">{{ stateText() }}</div>
                } @else {
                <p class="hint">Finalisez l’état des lieux de départ pour activer l’envoi.</p>
                }
              </div>
              @if (stateHref(); as h) {
              <a class="go" [href]="h" target="_blank" rel="noopener">Ouvrir WhatsApp</a>
              <button class="soft" (click)="copyLink()">
                {{ copied() ? '✓ Copié' : '🔗 Copier' }}
              </button>
              } @else { <button class="soft" (click)="tab.set('inspection')">📸 Préparer</button> }
            </article>
            <article class="card">
              <div class="ic mail">✉️</div>
              <div class="grow">
                <b>E-mail au client</b><small>{{ client()?.email || 'e-mail manquant' }}</small>
              </div>
              <app-contract-send
                [reservation]="reservation()"
                [client]="client()"
                [agency]="agency()"
              />
              @if (mailHref(); as h) { <a class="go alt" [href]="h">Écrire</a> }
            </article>
          </div>
          } }
        </div>

        <footer class="actions">
          @if (status() === 'en_attente') {
          <button class="btn" (click)="confirmIt()">✅ Accepter la réservation</button> } @if
          (status() === 'confirmee') {
          <button class="go" [class.pulse]="pulse()" (click)="tab.set('comm')">
            💬 Prévenir le client
          </button>
          } @if (status() !== 'annulee') {
          <button class="cancel" (click)="cancelIt()">Annuler</button> }
        </footer>
      </aside>
    </div>`,
  styles: [
    `
      .dhead small {
        color: var(--muted);
      }
      .drawer {
        transition: width 0.45s var(--ease);
      }
      .drawer.wide {
        width: min(900px, 100%);
      }
      .tabs {
        display: flex;
        gap: 6px;
        padding: 12px 24px 0;
        overflow-x: auto;
      }
      .tabs button {
        padding: 10px 16px;
        border: 0;
        border-radius: 12px 12px 0 0;
        background: transparent;
        cursor: pointer;
        white-space: nowrap;
        font: 600 0.85rem 'Inter';
        color: var(--muted);
        transition: all 0.3s var(--ease);
      }
      .tabs button.on {
        background: #fff;
        color: var(--ink);
        box-shadow: 0 -3px 0 var(--primary) inset;
      }
      .who {
        display: flex;
        gap: 16px;
        align-items: center;
      }
      .who small {
        color: var(--muted);
      }
      .banner {
        padding: 14px 18px;
        border-radius: 14px;
        background: #fef3c7;
        color: #92400e;
        font-weight: 600;
        font-size: 0.9rem;
        animation: fadeUp 0.5s var(--ease) backwards;
      }
      .banner.ok {
        background: #d1fae5;
        color: #047857;
      }
      .line {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 0;
        border-bottom: 1px dashed var(--line);
      }
      .line.disc b {
        color: #047857;
      }
      .opt {
        font-size: 0.85rem;
        text-align: right;
      }
      .line.total {
        border: 0;
        padding-top: 18px;
        font-size: 1.1rem;
      }
      .line.total b {
        font-size: 1.9rem;
        letter-spacing: -0.02em;
      }
      .comm {
        display: grid;
        gap: 14px;
      }
      .card {
        display: flex;
        gap: 14px;
        align-items: flex-start;
        flex-wrap: wrap;
        padding: 18px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 18px;
        animation: fadeUp 0.5s var(--ease) backwards;
        transition: box-shadow 0.3s;
      }
      .card:hover {
        box-shadow: var(--shadow);
      }
      .card.pulse {
        animation: glow 1.6s ease-out 3;
      }
      @keyframes glow {
        0% {
          box-shadow: 0 0 0 0 rgba(37, 211, 102, 0.5);
        }
        100% {
          box-shadow: 0 0 0 18px rgba(37, 211, 102, 0);
        }
      }
      .ic {
        width: 46px;
        height: 46px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 14px;
        font-size: 1.4rem;
      }
      .ic.wa {
        background: #dcfce7;
      }
      .ic.mail {
        background: #e0e7ff;
      }
      .grow {
        flex: 1;
        min-width: 200px;
      }
      .grow small {
        display: block;
        color: var(--muted);
      }
      .bubble {
        margin-top: 10px;
        padding: 12px 14px;
        border-radius: 4px 16px 16px 16px;
        background: #dcf8c6;
        color: #0b1220;
        white-space: pre-line;
        font-size: 0.82rem;
        line-height: 1.5;
        max-height: 150px;
        overflow: auto;
        animation: fadeUp 0.5s var(--ease) 0.1s backwards;
      }
      .hint {
        margin: 8px 0 0;
        color: var(--muted);
        font-size: 0.85rem;
      }
      .go {
        display: inline-flex;
        align-items: center;
        padding: 12px 20px;
        border-radius: 14px;
        background: #25d366;
        color: #fff;
        border: 0;
        cursor: pointer;
        font: 700 0.88rem 'Inter';
        transition: transform 0.25s var(--ease), box-shadow 0.25s;
      }
      .go:hover {
        transform: translateY(-2px);
        box-shadow: 0 12px 24px rgba(37, 211, 102, 0.4);
      }
      .go.alt {
        background: var(--primary);
      }
      .go.pulse {
        animation: glow 1.6s ease-out 3;
      }
      .actions {
        flex-wrap: wrap;
      }
      .cancel {
        padding: 14px 22px;
        border-radius: 14px;
        cursor: pointer;
        background: #fff;
        border: 2px solid #fecaca;
        color: #b91c1c;
        font: 600 0.9rem 'Inter';
        transition: all 0.25s var(--ease);
      }
      .cancel:hover {
        background: #fee2e2;
        transform: translateY(-2px);
      }
      .drawer-overlay {
        z-index: 2700;
      }
    `,
  ],
})
export class ReservationFileComponent implements OnInit {
  private users = inject(UserService);
  private api = inject(ReservationService);
  private agencySvc = inject(AgencyService);


  reservation = input.required<any>();
  closed = output<void>();
  changed = output<void>();
  agency = this.agencySvc.agency;

  client = signal<User | null>(null);
  docs = signal<MediaItem[]>([]);
  status = signal('');
  tab = signal<'client' | 'price' | 'contract' | 'inspection' | 'comm'>('client');
  stateToken = signal<string | null>(null);
  copied = signal(false);
  pulse = signal(false);

  tabs = [
    { key: 'client', label: '👤 Client' },
    { key: 'price', label: '💶 Prix' },
    { key: 'contract', label: '📝 Contrat' },
    { key: 'inspection', label: '📸 État des lieux' },
    { key: 'comm', label: '💬 Messages' },
  ] as const;

  statusLabel = computed(
    () =>
      ((
        { en_attente: 'En attente', confirmee: 'Acceptée', annulee: 'Annulée' } as Record<
          string,
          string
        >
      )[this.status()] ?? this.status())
  );
  licenseOk = computed(() =>
    this.docs().some((d) => d.kind === 'LICENSE' && d.review === 'VERIFIED')
  );
  price = computed(() => {
    const r = this.reservation(),
      discount = r.remise ?? 0;
    const days = Math.max(1, Math.round((+new Date(r.dateFin) - +new Date(r.dateDebut)) / 864e5));
    return {
      days,
      discount,
      total: r.prixTotal,
      subtotal: Math.round((r.prixTotal + discount) * 100) / 100,
    };
  });

  private cc = computed(() => this.agencySvc.agency()?.countryCode ?? '');
  stateLink = computed(() =>
    this.stateToken() ? `${environment.webUrl}/etat-du-vehicule/${this.stateToken()}` : null
  );

  acceptText = computed(() => {
    const r = this.reservation(),
      c = this.client(),
      a = this.agencySvc.agency();
    if (!c || !a) return '';
    return `Bonjour ${c.prenom} 👋\n\nVotre réservation n°${r.id} est *acceptée* ✅\n🚗 ${r.carName}\n📅 Du ${r.dateDebut} au ${r.dateFin}\n💶 Total : ${r.prixTotal} €\n🛡️ Dépôt de garantie : ${a.deposit} € (à la remise des clés)\n\nMerci de vous présenter avec votre permis et votre pièce d’identité.\n${a.name}`;
  });
  stateText = computed(() => {
    const c = this.client(),
      a = this.agencySvc.agency(),
      l = this.stateLink();
    return c && a && l
      ? `Bonjour ${c.prenom},\n\n📹 Voici l’état de votre véhicule avant la location : photos, vidéo, kilométrage et carburant enregistrés pour votre garantie.\n\n👉 ${l}\n\nMerci de le consulter et de confirmer.\n${a.name}`
      : '';
  });
  acceptHref = computed(() => {
    const c = this.client();
    return c?.telephone && this.acceptText()
      ? whatsappLink(c.telephone, this.cc(), this.acceptText())
      : null;
  });
  stateHref = computed(() => {
    const c = this.client();
    return c?.telephone && this.stateText()
      ? whatsappLink(c.telephone, this.cc(), this.stateText())
      : null;
  });
  mailHref = computed(() => {
    const c = this.client(),
      r = this.reservation();
    return c?.email
      ? `mailto:${c.email}?subject=${encodeURIComponent(
          'Votre réservation n°' + r.id
        )}&body=${encodeURIComponent(this.acceptText())}`
      : null;
  });

  ngOnInit() {
    this.status.set(this.reservation().statut);
    this.stateToken.set(this.reservation().inspectionToken ?? null);
    this.agencySvc.load();
    this.users.byId(this.reservation().userId).subscribe((u) => this.client.set(u));
  }

  copyLink() {
    const l = this.stateLink();
    if (l)
      navigator.clipboard?.writeText(l)?.then(() => {
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 1800);
      });
  }
  confirmIt() {
    if (!this.licenseOk() && !confirm('Le permis n’est pas encore vérifié. Accepter quand même ?'))
      return;
    this.setStatus('confirmee');
  }
  cancelIt() {
    if (confirm('Annuler cette réservation ?')) this.setStatus('annulee');
  }
  setStatus(v: string) {
    this.api.setStatus(this.reservation().id, v).subscribe(() => {
      this.status.set(v);
      this.changed.emit();
      if (v === 'confirmee') {
        this.tab.set('comm');
        this.pulse.set(true);
        setTimeout(() => this.pulse.set(false), 5000);
      }
    });
  }
}
