import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Msg } from '../../models/admin';
import { AgencyService } from '../../services/agency-service';
import { SpotDirective } from '../../shared/cinematic';
import { ago } from '../../shared/format';
import { TabStageComponent } from '../../shared/ui3d';
import { intlPhone, whatsappLink } from '../../shared/whatsapp';

@Component({
  selector: 'app-admin-messages',
  standalone: true,
  imports: [TabStageComponent, SpotDirective],
  template: ` <app-tab-stage
      icon="💬"
      title="Messages"
      subtitle="Les messages envoyés depuis le formulaire de contact du site"
    >
      <span class="ui-pill" [attr.data-t]="unread() ? 'red' : 'green'">{{
        unread() ? unread() + ' non lu(s)' : 'Tout est lu ✓'
      }}</span>
    </app-tab-stage>

    <div class="inbox" [class.reading]="!!cur()">
      <aside class="list ui-card">
        <input
          class="ui-in"
          placeholder="🔍 Rechercher…"
          [value]="q()"
          (input)="q.set($any($event.target).value)"
        />
        <div class="ui-chips f">
          @for (f of filters; track f.k) {
          <button
            type="button"
            class="ui-chip"
            [class.on]="filter() === f.k"
            (click)="filter.set(f.k)"
          >
            {{ f.l }}
          </button>
          }
        </div>
        <div class="items">
          @for (m of shown(); track m.id; let i = $index) {
          <button
            type="button"
            class="mrow"
            [class.on]="sel() === m.id"
            [class.new]="m.statut === 'NEW'"
            [style.--i]="i"
            (click)="select(m)"
          >
            <span class="av">{{ ini(m) }}</span>
            <span class="tx"
              ><b>{{ m.nomComplet }}</b
              ><small>{{ m.sujet }}</small
              ><em>{{ m.message }}</em></span
            >
            <span class="meta"
              ><time>{{ ago(m.dateEnvoi) }}</time
              >@if (m.statut === 'NEW') { <i class="dot"></i> } @else if (m.statut === 'REPLIED') {
              <span class="rp">↩</span> }</span
            >
          </button>
          } @empty {
          <div class="ui-empty">
            <div>📭</div>
            <p>Aucun message.</p>
          </div>
          }
        </div>
      </aside>

      <section class="read ui-card" appSpot>
        @if (cur(); as m) {
        <button type="button" class="back" (click)="sel.set(null)">← Retour</button>
        <header>
          <span class="av big">{{ ini(m) }}</span>
          <div class="grow">
            <h3>{{ m.sujet }}</h3>
            <small
              >{{ m.nomComplet }} · {{ m.email }}@if (m.telephone) { · {{ m.telephone }} }</small
            >
          </div>
          <time>{{ ago(m.dateEnvoi) }}</time>
        </header>
        <div class="bubble">{{ m.message }}</div>
        <div class="acts">
          <a class="ui-btn" [href]="mail(m)">✉️ Répondre par e-mail</a>
          @if (waLink(m); as w) {
          <a class="ui-btn wa" [href]="w" target="_blank" rel="noopener"
            >💬 WhatsApp +{{ waNumber(m) }}</a
          >
          }
        </div>
        <div class="st">
          <span>Statut</span>
          <div class="ui-seg" [style.--n]="3" [style.--idx]="si(m)">
            <i></i>@for (s of statuses; track s.k) {
            <button type="button" [class.on]="m.statut === s.k" (click)="setStatus(m, s.k)">
              {{ s.l }}
            </button>
            }
          </div>
          @if (confirm()) {
          <button type="button" class="ui-btn red sm" (click)="del(m)">
            Supprimer définitivement ?</button
          ><button type="button" class="ui-btn ghost sm" (click)="confirm.set(false)">Non</button> }
          @else {
          <button type="button" class="ui-btn ghost sm" (click)="confirm.set(true)">
            🗑️ Supprimer
          </button>
          }
        </div>
        } @else {
        <div class="ui-empty big">
          <div>💌</div>
          <p>Choisissez un message pour le lire.</p>
        </div>
        }
      </section>
    </div>`,
  styles: [
    `
      .inbox {
        display: grid;
        grid-template-columns: minmax(300px, 380px) minmax(0, 1fr);
        gap: 18px;
        align-items: start;
      }
      .list {
        display: grid;
        gap: 12px;
        padding: 16px;
      }
      .f {
        margin: 0;
      }
      .items {
        display: grid;
        gap: 6px;
        max-height: 560px;
        overflow-y: auto;
      }
      .mrow {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 12px;
        border: 1px solid transparent;
        border-radius: 16px;
        background: transparent;
        cursor: pointer;
        text-align: left;
        color: inherit;
        font: inherit;
        animation: fadeUp 0.4s var(--ease) backwards;
        animation-delay: calc(var(--i) * 40ms);
        transition: transform 0.35s var(--ease), background 0.3s, border-color 0.3s;
      }
      .mrow:hover {
        background: #f8fafc;
        transform: translateX(5px);
      }
      .mrow.on {
        background: #eef2ff;
        border-color: #c7d2fe;
      }
      .mrow.new {
        background: #f5f7ff;
      }
      .av {
        width: 42px;
        height: 42px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: linear-gradient(135deg, #6366f1, #a855f7);
        color: #fff;
        font: 700 0.8rem 'Inter';
      }
      .av.big {
        width: 54px;
        height: 54px;
        font-size: 1rem;
      }
      .tx {
        flex: 1;
        min-width: 0;
        display: grid;
      }
      .tx b {
        font-size: 0.9rem;
      }
      .tx small {
        color: #475569;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tx em {
        color: var(--muted);
        font-size: 0.75rem;
        font-style: normal;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .meta {
        display: grid;
        justify-items: end;
        gap: 6px;
        color: var(--muted);
        font-size: 0.68rem;
        white-space: nowrap;
      }
      .dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--primary);
        box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.2);
      }
      .rp {
        color: #047857;
        font-size: 0.9rem;
      }
      .read {
        min-height: 420px;
        display: grid;
        align-content: start;
        gap: 16px;
      }
      header {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      header h3 {
        margin: 0;
      }
      header small,
      header time {
        color: var(--muted);
      }
      .grow {
        flex: 1;
        min-width: 0;
      }
      .bubble {
        padding: 18px 20px;
        border-radius: 6px 22px 22px 22px;
        background: #f1f5f9;
        color: #334155;
        line-height: 1.7;
        white-space: pre-wrap;
        animation: fadeUp 0.5s var(--ease);
      }
      .acts {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .st {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        padding-top: 14px;
        border-top: 1px dashed var(--line);
      }
      .st > span {
        color: var(--muted);
        font: 600 0.8rem 'Inter';
      }
      .back {
        display: none;
        justify-self: start;
        border: 0;
        background: none;
        color: var(--primary);
        font: 600 0.85rem 'Inter';
        cursor: pointer;
      }
      @media (max-width: 900px) {
        .inbox {
          grid-template-columns: minmax(0, 1fr);
        }
        .inbox.reading .list {
          display: none;
        }
        .inbox:not(.reading) .read {
          display: none;
        }
        .back {
          display: block;
        }
      }
    `,
  ],
})
export class AdminMessagesComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private agency = inject(AgencyService);
  private api = environment.apiUrl + '/contacts';
  ago = ago;

  filters = [
    { k: 'ALL', l: 'Tous' },
    { k: 'NEW', l: 'Non lus' },
    { k: 'READ', l: 'Lus' },
    { k: 'REPLIED', l: 'Répondus' },
  ];
  statuses = [
    { k: 'NEW', l: 'Non lu' },
    { k: 'READ', l: 'Lu' },
    { k: 'REPLIED', l: 'Répondu' },
  ] as const;
  items = signal<Msg[]>([]);
  filter = signal('ALL');
  q = signal('');
  sel = signal<number | null>(null);
  confirm = signal(false);
  cur = computed(() => this.items().find((m) => m.id === this.sel()) ?? null);
  unread = computed(() => this.items().filter((m) => m.statut === 'NEW').length);
  shown = computed(() => {
    const q = this.q().trim().toLowerCase(),
      f = this.filter();
    return this.items().filter(
      (m) =>
        (f === 'ALL' || m.statut === f) &&
        (!q || `${m.nomComplet} ${m.email} ${m.sujet} ${m.message}`.toLowerCase().includes(q))
    );
  });

  ngOnInit() {
    this.agency.load();
    this.http.get<Msg[]>(this.api).subscribe({
      next: (l) => {
        this.items.set(l);
        const id = +(this.route.snapshot.queryParamMap.get('open') ?? 0);
        const m = l.find((x) => x.id === id);
        if (m) this.select(m);
      },
      error: () => this.items.set([]),
    });
  }
  ini(m: Msg) {
    return m.nomComplet
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
  si(m: Msg) {
    return this.statuses.findIndex((s) => s.k === m.statut);
  }
  mail(m: Msg) {
    return `mailto:${m.email}?subject=${encodeURIComponent(
      'Re: ' + m.sujet
    )}&body=${encodeURIComponent('Bonjour ' + m.nomComplet + ',\n\n')}`;
  }
  waLink(m: Msg) {
    return m.telephone
      ? whatsappLink(
          m.telephone,
          this.agency.agency()?.countryCode ?? '',
          `Bonjour ${m.nomComplet}, merci pour votre message « ${m.sujet} ». `
        )
      : null;
  }
  waNumber(m: Msg) {
    return m.telephone ? intlPhone(m.telephone, this.agency.agency()?.countryCode ?? '') : '';
  }

  select(m: Msg) {
    this.sel.set(m.id);
    this.confirm.set(false);
    if (m.statut === 'NEW') this.setStatus(m, 'READ');
  }
  setStatus(m: Msg, s: 'NEW' | 'READ' | 'REPLIED') {
    this.items.update((l) => l.map((x) => (x.id === m.id ? { ...x, statut: s } : x)));
    this.http
      .put(`${this.api}/${m.id}/status`, null, { params: { value: s } })
      .subscribe({
        error: () =>
          this.items.update((l) => l.map((x) => (x.id === m.id ? { ...x, statut: m.statut } : x))),
      });
  }
  del(m: Msg) {
    this.http.delete(`${this.api}/${m.id}`).subscribe({
      next: () => {
        this.items.update((l) => l.filter((x) => x.id !== m.id));
        this.sel.set(null);
        this.confirm.set(false);
      },
    });
  }
}
