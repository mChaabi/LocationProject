import {
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { READY_TABS } from '../../shared/admin-tabs';
import { can } from '../../shared/perm';
import { setFx } from '../../shared/perf-guard';
import { SwitchComponent } from '../../shared/ui3d';
import { AdminBadges } from './admin-badges';

interface Item {
  key: string;
  icon: string;
  label: string;
  perm?: string;
  owner?: boolean;
  badge?: 'pending' | 'messages' | 'unpaid' | 'alerts';
}
interface Group {
  title: string;
  items: Item[];
}

const GROUPS: Group[] = [
  {
    title: 'Pilotage',
    items: [
      { key: 'dashboard', icon: '📊', label: 'Tableau de bord' },
      {
        key: 'reservations',
        icon: '📅',
        label: 'Réservations',
        perm: 'MANAGE_RESERVATIONS',
        badge: 'pending',
      },
      {
        key: 'messages',
        icon: '💬',
        label: 'Messages',
        perm: 'MANAGE_MESSAGES',
        badge: 'messages',
      },
    ],
  },
  {
    title: 'Flotte',
    items: [
      { key: 'cars', icon: '🚗', label: 'Voitures', perm: 'MANAGE_CARS' },
      { key: 'fiches', icon: '📋', label: 'Fiches voitures', perm: 'MANAGE_CARS' },
      { key: 'options', icon: '➕', label: 'Options et assurances', perm: 'MANAGE_CARS' },
      {
        key: 'depenses',
        icon: '🔧',
        label: 'Dépenses et entretien',
        perm: 'MANAGE_MAINTENANCE',
        badge: 'alerts',
      },
    ],
  },
  {
    title: 'Finance',
    items: [
      {
        key: 'impayes',
        icon: '💳',
        label: 'Impayés et paiements',
        perm: 'MANAGE_PAYMENTS',
        badge: 'unpaid',
      },
      { key: 'promos', icon: '🏷️', label: 'Promotions', owner: true },
    ],
  },
  {
    title: 'Clients',
    items: [{ key: 'clients', icon: '👥', label: 'Clients', perm: 'MANAGE_RESERVATIONS' }],
  },
  {
    title: 'Administration',
    items: [
      { key: 'equipe', icon: '🛡️', label: 'Équipe et droits', owner: true },
      { key: 'agency', icon: '🏢', label: 'Agence', owner: true },
    ],
  },
];

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [RouterLink, SwitchComponent],
  template: ` <aside class="side" [class.collapsed]="collapsed()" [class.open]="drawer()">
      <header class="brand">
        <span class="mark">A</span>
        <div class="bt">
          <b>Espace <em>Agence</em></b
          ><small>{{ role() }}</small>
        </div>
        <button
          type="button"
          class="col"
          (click)="toggleCollapse()"
          [attr.aria-label]="collapsed() ? 'Agrandir' : 'Réduire'"
        >
          {{ collapsed() ? '»' : '«' }}
        </button>
      </header>

      <nav (pointermove)="spot($event)">
        @for (g of groups(); track g.title) {
        <p class="gt">{{ g.title }}</p>
        @for (it of g.items; track it.key; let i = $index) {
        <button
          type="button"
          class="it"
          [class.on]="active() === it.key"
          [disabled]="!ready(it)"
          [style.--i]="i"
          [attr.title]="collapsed() ? it.label : null"
          (click)="choose(it)"
        >
          <span class="ic">{{ it.icon }}</span
          ><span class="lb">{{ it.label }}</span> @if (!ready(it)) { <em class="soon">Bientôt</em> }
          @else if (badge(it); as n) { <em class="bd">{{ n }}</em> }
        </button>
        } }
      </nav>

      <footer class="me">
        <a routerLink="/home" class="site">🌐 <span>Voir le site</span></a>
        <div class="fxrow">
          <span>⚡ Animations : {{ fxLite() ? 'légères' : 'complètes' }}</span
          ><app-switch [on]="!fxLite()" (toggled)="setFxMode($event)" />
        </div>
        <div class="who">
          <span class="av">{{ initials() }}</span>
          <div class="wt">
            <b>{{ name() }}</b
            ><small>{{ role() }}</small>
          </div>
        </div>
      </footer>
    </aside>

    <button type="button" class="fab" (click)="drawer.set(true)" aria-label="Menu">☰</button>
    @if (drawer()) {
    <div class="scrim" (click)="drawer.set(false)"></div>
    }`,
  styles: [
    `
      :host {
        display: block;
      } /* the panel is fixed: the page column is sized by --side-w */
      .side {
        position: fixed;
        z-index: 60;
        top: 92px;
        left: 14px;
        bottom: 14px;
        width: var(--side-w, 278px);
        padding: 20px 14px 14px;
        color: #fff;
        border-radius: 26px;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: #334155 transparent;
        transition: width 0.45s var(--ease-cine);
        background: linear-gradient(180deg, #0b1220, #111a38 70%, #1a1450);
        box-shadow: 0 30px 70px rgba(11, 18, 32, 0.4);
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 4px 6px 18px;
      }
      .mark {
        width: 42px;
        height: 42px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 14px;
        background: linear-gradient(135deg, #6366f1, #a855f7);
        font: 800 1.2rem 'Inter';
        box-shadow: 0 10px 24px rgba(99, 102, 241, 0.5);
      }
      .bt {
        flex: 1;
        min-width: 0;
        white-space: nowrap;
      }
      .bt b {
        display: block;
      }
      .bt em {
        color: #a5b4fc;
        font-style: normal;
      }
      .bt small {
        color: #94a3b8;
      }
      .col {
        width: 30px;
        height: 30px;
        border: 0;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.08);
        color: #cbd5e1;
        cursor: pointer;
        transition: background 0.3s, transform 0.3s var(--ease);
      }
      .col:hover {
        background: rgba(255, 255, 255, 0.18);
        transform: scale(1.1);
      }
      nav {
        display: grid;
        gap: 2px;
      }
      .gt {
        margin: 16px 10px 6px;
        color: #64748b;
        font: 700 0.66rem 'Inter';
        letter-spacing: 0.12em;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .it {
        position: relative;
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 10px;
        border: 0;
        border-radius: 14px;
        background: transparent;
        color: #cbd5e1;
        cursor: pointer;
        text-align: left;
        font: 600 0.88rem 'Inter';
        white-space: nowrap;
        overflow: hidden;
        transition: transform 0.35s var(--ease), background 0.3s, color 0.3s;
      }
      .it::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        opacity: 0;
        background: radial-gradient(
          130px circle at var(--mx, 50%) var(--my, 50%),
          rgba(129, 140, 248, 0.38),
          transparent 70%
        );
        transition: opacity 0.3s;
      }
      .it::before {
        content: '';
        position: absolute;
        left: 0;
        top: 20%;
        bottom: 20%;
        width: 4px;
        border-radius: 0 4px 4px 0;
        background: linear-gradient(#818cf8, #c084fc);
        transform: scaleY(0);
        transition: transform 0.45s var(--ease);
      }
      .ic {
        position: relative;
        z-index: 1;
        width: 34px;
        height: 34px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 11px;
        background: rgba(255, 255, 255, 0.07);
        font-size: 1.05rem;
        transition: transform 0.45s var(--ease), background 0.3s;
      }
      .lb {
        position: relative;
        z-index: 1;
        flex: 1;
      }
      .it:hover:not(:disabled) {
        transform: translateX(5px);
        background: rgba(255, 255, 255, 0.05);
        color: #fff;
      }
      .it:hover:not(:disabled)::after {
        opacity: 1;
      }
      .it:hover:not(:disabled) .ic {
        transform: translateY(-3px) rotate(-9deg) scale(1.15);
        background: rgba(255, 255, 255, 0.14);
      }
      .it:active:not(:disabled) {
        transform: translateX(2px) scale(0.98);
      }
      .it.on {
        color: #fff;
        background: linear-gradient(90deg, rgba(99, 102, 241, 0.35), rgba(168, 85, 247, 0.12));
      }
      .it.on::before {
        transform: scaleY(1);
      }
      .it.on .ic {
        background: linear-gradient(135deg, #6366f1, #a855f7);
        box-shadow: 0 8px 20px rgba(99, 102, 241, 0.5);
      }
      .it:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .soon {
        position: relative;
        z-index: 1;
        padding: 2px 8px;
        border-radius: 99px;
        background: rgba(255, 255, 255, 0.1);
        color: #94a3b8;
        font: 600 0.6rem 'Inter';
        font-style: normal;
      }
      .bd {
        position: relative;
        z-index: 1;
        min-width: 22px;
        padding: 2px 7px;
        border-radius: 99px;
        background: #ef4444;
        color: #fff;
        font: 700 0.68rem 'Inter';
        font-style: normal;
        text-align: center;
      }
      .me {
        display: grid;
        gap: 10px;
        margin-top: 18px;
        padding-top: 14px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }
      .site {
        display: flex;
        gap: 10px;
        align-items: center;
        padding: 8px 10px;
        border-radius: 12px;
        color: #94a3b8;
        font-size: 0.82rem;
        white-space: nowrap;
        transition: background 0.3s, color 0.3s;
      }
      .site:hover {
        background: rgba(255, 255, 255, 0.07);
        color: #fff;
      }
      .fxrow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.05);
        color: #cbd5e1;
        font-size: 0.8rem;
        white-space: nowrap;
      }
      .who {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.05);
      }
      .av {
        width: 36px;
        height: 36px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: linear-gradient(135deg, #6366f1, #a855f7);
        font: 700 0.8rem 'Inter';
      }
      .wt {
        min-width: 0;
        white-space: nowrap;
      }
      .wt b {
        display: block;
        font-size: 0.82rem;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .wt small {
        color: #94a3b8;
      }
      .collapsed .bt,
      .collapsed .lb,
      .collapsed .gt,
      .collapsed .wt,
      .collapsed .site span,
      .collapsed .soon,
      .collapsed .fxrow span {
        display: none;
      }
      .collapsed .it {
        justify-content: center;
        padding: 8px;
      }
      .collapsed .bd {
        position: absolute;
        top: 4px;
        right: 6px;
        min-width: 0;
        padding: 1px 5px;
        font-size: 0.58rem;
        z-index: 2;
      }
      .collapsed .brand {
        flex-direction: column;
        padding-bottom: 12px;
      }
      .collapsed .who,
      .collapsed .site,
      .collapsed .fxrow {
        justify-content: center;
        padding: 6px;
      }
      .fab,
      .scrim {
        display: none;
      }
      @media (max-width: 900px) {
        .side {
          top: 0;
          bottom: 0;
          left: 0;
          width: 285px;
          z-index: 2600;
          border-radius: 0 26px 26px 0;
          transform: translateX(-105%);
          transition: transform 0.5s var(--ease-cine);
        }
        .side.open {
          transform: none;
        }
        .collapsed .bt,
        .collapsed .lb,
        .collapsed .gt,
        .collapsed .wt,
        .collapsed .site span,
        .collapsed .fxrow span {
          display: revert;
        }
        .col {
          display: none;
        }
        .fab {
          position: fixed;
          z-index: 2400;
          left: 16px;
          bottom: calc(18px + env(safe-area-inset-bottom, 0px));
          display: grid;
          place-items: center;
          width: 54px;
          height: 54px;
          border: 0;
          border-radius: 50%;
          color: #fff;
          font-size: 1.3rem;
          cursor: pointer;
          background: linear-gradient(135deg, #6366f1, #a855f7);
          box-shadow: 0 14px 34px rgba(99, 102, 241, 0.55);
        }
        .scrim {
          display: block;
          position: fixed;
          inset: 0;
          z-index: 2500;
          background: rgba(5, 8, 18, 0.6);
        }
      }
    `,
  ],
})
export class AdminSidebarComponent implements OnInit, OnDestroy {
  active = input.required<string>();
  pick = output<string>();
  private auth = inject(AuthService);
  private badges = inject(AdminBadges);
  private obs?: MutationObserver;

  collapsed = signal(
    typeof localStorage !== 'undefined' && localStorage.getItem('admin.collapsed') === '1'
  );
  drawer = signal(false);
  fxLite = signal(
    typeof document !== 'undefined' && document.documentElement.dataset['fx'] === 'lite'
  );
  user = this.auth.currentUser;
  role = computed(() => (this.user()?.role === 'admin' ? 'Propriétaire' : 'Équipe'));
  name = computed(() => `${this.user()?.prenom ?? ''} ${this.user()?.nom ?? ''}`.trim());
  initials = computed(() =>
    ((this.user()?.prenom?.[0] ?? '') + (this.user()?.nom?.[0] ?? '')).toUpperCase()
  );
  groups = computed(() => {
    const u = this.user();
    return GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((it) => (it.owner ? u?.role === 'admin' : !it.perm || can(u, it.perm))),
    })).filter((g) => g.items.length);
  });

  constructor() {
    this.applyWidth();
    effect(() => {
      this.collapsed();
      this.applyWidth();
    });
  }
  /** the page column and the fixed panel both read this variable */
  private applyWidth() {
    if (typeof document !== 'undefined')
      document.documentElement.style.setProperty('--side-w', this.collapsed() ? '84px' : '278px');
  }

  ngOnInit() {
    this.badges.start();
    if (typeof document === 'undefined') return;
    this.obs = new MutationObserver(() =>
      this.fxLite.set(document.documentElement.dataset['fx'] === 'lite')
    );
    this.obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-fx'] });
  }
  ngOnDestroy() {
    this.obs?.disconnect();
    if (typeof document !== 'undefined') document.documentElement.style.removeProperty('--side-w');
  }

  ready = (it: Item) => READY_TABS.has(it.key);
  badge(it: Item): number {
    return it.badge ? this.badges[it.badge]() : 0;
  }
  choose(it: Item) {
    if (!this.ready(it)) return;
    this.pick.emit(it.key);
    this.drawer.set(false);
  }
  toggleCollapse() {
    this.collapsed.update((c) => !c);
    try {
      localStorage.setItem('admin.collapsed', this.collapsed() ? '1' : '0');
    } catch {
      /* ignore */
    }
  }
  setFxMode(full: boolean) {
    setFx(full ? 'full' : 'lite');
  }
  spot(e: PointerEvent) {
    const el = (e.target as HTMLElement).closest('.it') as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }
}
