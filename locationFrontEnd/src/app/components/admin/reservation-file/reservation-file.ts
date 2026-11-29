import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { ClientDocsComponent } from '../../../shared/client-docs';
import { UserService } from '../../../services/user-service';
import { ReservationService } from '../../../services/reservation-service';
import { User } from '../../../models/user';
import { MediaItem } from '../../../models/media';
import { ContractSignComponent } from '../../../shared/contract-sign/contract-sign';
import { AgencyService } from '../../../services/agency-service';
import { environment } from '../../../../environments/environment';
import { whatsappLink } from '../../../shared/whatsapp';
import { InspectionEditorComponent } from '../../../shared/inspection-editor/inspection-editor';

@Component({
  selector: 'app-reservation-file',
  standalone: true,
  imports: [ClientDocsComponent, ContractSignComponent, InspectionEditorComponent],
  template: `
    @let r = reservation();
    <div class="drawer-overlay" (click)="closed.emit()">
      <aside class="drawer" [class.wide]="wide()" (click)="$event.stopPropagation()">
        <header class="dhead">
          <div>
            <b>{{ r.carName }}</b><br />
            <small>{{ r.dateDebut }} → {{ r.dateFin }} · {{ price().days }} jour(s)</small>
          </div>
          <span [class]="'st ' + status()">{{ status().replace('_', ' ') }}</span>
          <button class="x" (click)="closed.emit()" aria-label="Fermer">✕</button>
        </header>

        <nav class="tabs">
          @for (t of tabs; track t.key) {
            <button [class.on]="tab() === t.key" [disabled]="!t.ready" (click)="tab.set(t.key)">
              {{ t.label }}
              @if (!t.ready) {
                <i>bientôt</i>
              }
            </button>
          }
        </nav>

        <div class="dbody">
          @switch (tab()) {
            @case ('contract') {
              <app-contract-sign [reservationId]="r.id" [userId]="r.userId" [shareable]="true" />
            }
            @case ('client') {
              @if (client(); as c) {
                <div class="panel who">
                  <span class="avatar">{{ (c.prenom[0] + c.nom[0]).toUpperCase() }}</span>
                  <div>
                    <b>{{ c.prenom }} {{ c.nom }}</b><br />
                    <small>{{ c.email }}</small><br />
                    <small>📞 {{ c.telephone }}</small>
                  </div>
                </div>
              }
              <div class="banner" [class.ok]="licenseOk()">
                {{
                  licenseOk()
                    ? '✅ Permis vérifié : prêt pour la remise des clés'
                    : '⚠️ Permis non vérifié : contrôlez-le avant la remise des clés'
                }}
              </div>
              <app-client-docs [userId]="r.userId" mode="admin" (itemsChange)="docs.set($event)" />
            }
            @case ('inspection') {
              <app-inspection-editor [reservationId]="r.id" (finalized)="stateToken.set($event)" />
            }
            @case ('price') {
              <div class="panel price">
                <div class="line">
                  <span>Sous-total ({{ price().days }} j)</span><b>{{ price().subtotal }}€</b>
                </div>

                @if (price().discount > 0) {
                  <div class="line disc">
                    <span>
                      Remises
                      @if (r.promoCode) {
                        · 🏷️ {{ r.promoCode }}
                      }
                    </span>
                    <b>−{{ price().discount }}€</b>
                  </div>
                }

                @if (r.extras) {
                  <div class="line">
                    <span>Options</span><b class="opt">{{ r.extras }}</b>
                  </div>
                }
                <div class="line total">
                  <span>Total à payer</span><b>{{ price().total }}€</b>
                </div>
              </div>
            }
          }
        </div>

        <footer class="actions">
          @if (status() === 'en_attente') {
            <button class="btn" (click)="confirmIt()">✅ Accepter la réservation</button>
          }
          @if (status() === 'confirmee') {
            @if (acceptHref(); as href) {
              <a class="wa" [class.nudge]="justConfirmed()" [href]="href" target="_blank" rel="noopener">
                💬 Prévenir le client
              </a>
            }
            @if (stateHref(); as href) {
              <a class="wa" [href]="href" target="_blank" rel="noopener">📹 Envoyer l’état du véhicule</a>
            } @else {
              <button class="soft" (click)="tab.set('inspection')">📸 Préparer l’état du véhicule</button>
            }
            @if (stateLink()) {
              <button class="soft" (click)="copyLink()">{{ copied() ? '✓ Copié' : '🔗 Copier le lien' }}</button>
            }
          }
          @if (status() !== 'annulee') {
            <button class="cancel" (click)="setStatus('annulee')">Annuler</button>
          }
        </footer>
      </aside>
    </div>
  `,
  styles: [
    `
      .dhead small { color: var(--muted); }
      .tabs { display: flex; gap: 6px; padding: 12px 24px 0; overflow-x: auto; }
      .tabs button {
        padding: 10px 16px; border: 0; border-radius: 12px 12px 0 0; background: transparent;
        cursor: pointer; font: 600 0.85rem 'Inter'; color: var(--muted); white-space: nowrap;
        transition: all 0.3s var(--ease);
      }
      .tabs button.on { background: #fff; color: var(--ink); box-shadow: 0 -2px 0 var(--primary) inset; }
      .tabs button:disabled { cursor: not-allowed; opacity: 0.55; }
      .tabs i {
        margin-left: 6px; padding: 2px 8px; border-radius: 99px; background: #e5e7eb;
        font-size: 0.65rem; font-style: normal;
      }
      .who { display: flex; gap: 16px; align-items: center; }
      .who small { color: var(--muted); }
      .banner {
        padding: 14px 18px; border-radius: 14px; background: #fef3c7; color: #92400e;
        font-weight: 600; font-size: 0.9rem; animation: fadeUp 0.5s var(--ease) backwards;
      }
      .banner.ok { background: #d1fae5; color: #047857; }
      .line {
        display: flex; justify-content: space-between; gap: 16px; padding: 12px 0;
        border-bottom: 1px dashed var(--line);
      }
      .line.disc b { color: #047857; }
      .opt { font-size: 0.85rem; text-align: right; }
      .line.total { border: 0; padding-top: 18px; font-size: 1.1rem; }
      .line.total b { font-size: 1.9rem; letter-spacing: -0.02em; }
      .actions {
        position: sticky; bottom: 0; display: flex; flex-wrap: wrap; gap: 12px; padding: 16px 24px;
        background: rgba(246, 247, 251, 0.92); backdrop-filter: blur(10px); border-top: 1px solid var(--line);
      }
      .cancel {
        padding: 14px 22px; border-radius: 14px; cursor: pointer; background: #fff;
        border: 2px solid #fecaca; color: #b91c1c; font: 600 0.9rem 'Inter';
        transition: all 0.25s var(--ease);
      }
      .cancel:hover { background: #fee2e2; transform: translateY(-2px); }
      .drawer { transition: width 0.45s var(--ease); }
      .drawer.wide { width: min(900px, 100%); }
      .wa {
        display: inline-flex; align-items: center; gap: 6px; padding: 13px 20px; border-radius: 14px;
        background: #25d366; color: #fff; font: 700 0.9rem 'Inter';
        transition: transform 0.25s var(--ease), box-shadow 0.25s;
      }
      .wa:hover { transform: translateY(-2px); box-shadow: 0 12px 24px rgba(37, 211, 102, 0.4); }
      .wa.nudge { animation: waRing 1.6s ease-out 3; }
      @keyframes waRing {
        0% { box-shadow: 0 0 0 0 rgba(37, 211, 102, 0.6); }
        100% { box-shadow: 0 0 0 18px rgba(37, 211, 102, 0); }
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

  stateToken = signal<string | null>(null);
  copied = signal(false);
  justConfirmed = signal(false);

  client = signal<User | null>(null);
  docs = signal<MediaItem[]>([]);
  status = signal('');
  tab = signal<'client' | 'price' | 'contract' | 'inspection'>('client');

  tabs = [
    { key: 'client' as const, label: '👤 Client & documents', ready: true },
    { key: 'price' as const, label: '💶 Prix', ready: true },
    { key: 'contract' as const, label: '📝 Contrat', ready: true },
    { key: 'inspection' as const, label: '📸 État des lieux', ready: true },
    { key: 'payment' as any, label: '💳 Paiement', ready: false },
  ];

  wide = computed(() => this.tab() === 'inspection');
  stateLink = computed(() =>
    this.stateToken() ? `${environment.webUrl}/etat-du-vehicule/${this.stateToken()}` : '',
  );

  licenseOk = computed(() =>
    this.docs().some((d) => d.kind === 'LICENSE' && d.review === 'VERIFIED'),
  );

  price = computed(() => {
    const r = this.reservation();
    const discount = r.remise ?? 0;
    const days = Math.max(1, Math.round((+new Date(r.dateFin) - +new Date(r.dateDebut)) / 864e5));
    return {
      days,
      discount,
      total: r.prixTotal,
      subtotal: Math.round((r.prixTotal + discount) * 100) / 100,
    };
  });

  private wa(text: string) {
    const c = this.client();
    return c?.telephone
      ? whatsappLink(c.telephone, this.agencySvc.agency()?.countryCode ?? '', text)
      : null;
  }

  acceptHref = computed(() => {
    const r = this.reservation();
    const c = this.client();
    const a = this.agencySvc.agency();
    if (!c || !a) return null;
    return this.wa(
      `Bonjour ${c.prenom} 👋\n\nVotre réservation n°${r.id} est *acceptée* ✅\n🚗 ${r.carName}\n📅 Du ${r.dateDebut} au ${r.dateFin}\n💶 Total : ${r.prixTotal} €\n🛡️ Dépôt de garantie : ${a.deposit} € (à la remise des clés)\n\nMerci de vous présenter avec votre permis et votre pièce d’identité.\n${a.name}`,
    );
  });

  stateHref = computed(() => {
    const c = this.client();
    const a = this.agencySvc.agency();
    const link = this.stateLink();
    if (!c || !a || !link) return null;
    return this.wa(
      `Bonjour ${c.prenom},\n\n📹 Voici l’état de votre véhicule avant la location : photos, vidéo, kilométrage et carburant enregistrés pour votre garantie.\n\n👉 ${link}\n\nMerci de le consulter et de confirmer.\n${a.name}`,
    );
  });

  copyLink() {
    const l = this.stateLink();
    if (l) {
      navigator.clipboard?.writeText(l)?.then(() => {
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 1800);
      });
    }
  }

  ngOnInit() {
    const r = this.reservation();
    this.status.set(r.statut);
    this.users.byId(r.userId).subscribe((u) => this.client.set(u));
    this.agencySvc.load();
    this.stateToken.set(r.inspectionToken ?? r.inspection_token ?? null);
  }

  confirmIt() {
    if (!this.licenseOk() && !confirm('Le permis n’est pas vérifié. Confirmer quand même ?')) {
      return;
    }
    this.setStatus('confirmee');
  }

  setStatus(v: string) {
    this.api.setStatus(this.reservation().id, v).subscribe(() => {
      if (v === 'confirmee') this.justConfirmed.set(true);
      this.status.set(v);
      this.changed.emit();
    });
  }
}