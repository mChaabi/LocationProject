import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ClientDocsComponent } from '../../../shared/client-docs';
import { TabStageComponent } from '../../../shared/ui3d';
import { UserService } from '../../../services/user-service';
import { ReservationService } from '../../../services/reservation-service';
import { AgencyService } from '../../../services/agency-service';
import { fmtDate } from '../../../shared/format';
import { User } from '../../../models/user';
import { whatsappLink } from '../../../shared/whatsapp';


interface Res { id: number; userId?: string | number; carName: string; dateDebut: string; dateFin: string; prixTotal: number; statut: string; }
interface Stat { count: number; confirmed: number; spent: number; last: string | null; }
const NONE: Stat = { count: 0, confirmed: 0, spent: 0, last: null };
const FILTERS = [{ k: 'ALL', l: 'Tous' }, { k: 'BOOKED', l: 'Avec location' }, { k: 'NONE', l: 'Sans location' }, { k: 'LOYAL', l: '⭐ Fidèles' }];
const SORTS = [{ k: 'new', l: 'Plus récents' }, { k: 'az', l: 'Nom A → Z' }, { k: 'res', l: 'Plus de locations' }, { k: 'spent', l: 'Plus dépensé' }];
const eur = (v: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v ?? 0);

@Component({
  selector: 'app-admin-clients', standalone: true, imports: [ClientDocsComponent, TabStageComponent],
  template: `
    <app-tab-stage icon="👥" title="Clients" subtitle="Votre base clients, leurs documents et leurs locations">
      <span class="ui-pill">{{ clients().length }} client(s)</span>
    </app-tab-stage>

    <div class="kp">
      <article class="ui-card k"><small>Clients</small><b>{{ clients().length }}</b></article>
      <article class="ui-card k"><small>Nouveaux (30 j)</small><b>{{ newCount() }}</b></article>
      <article class="ui-card k"><small>Ont déjà loué</small><b>{{ bookedCount() }}</b></article>
      <article class="ui-card k"><small>Fidèles</small><b>{{ count('LOYAL') }}</b></article>
    </div>

    <div class="tools">
      <input class="ui-in q" placeholder="🔍 Nom, e-mail, téléphone…" [value]="q()" (input)="q.set($any($event.target).value)">
      <div class="ui-seg" [style.--n]="4" [style.--idx]="fi()"><i></i>
        @for (f of filters; track f.k) { <button type="button" [class.on]="filter() === f.k" (click)="filter.set(f.k)">{{ f.l }}</button> }
      </div>
      <select class="ui-in sort" [value]="sort()" (change)="sort.set($any($event.target).value)">@for (s of sorts; track s.k) { <option [value]="s.k">{{ s.l }}</option> }</select>
    </div>

    @if (list() === null) {
      <div class="grid">@for (n of [1, 2, 3]; track n) { <div class="skeleton" style="height:210px"></div> }</div>
    } @else {
      <div class="grid">
        @for (u of shown(); track u.id; let i = $index) {
          <article class="cl ui-card" [style.--i]="i">
            <header>
              <span class="av">{{ initials(u) }}</span>
              <div class="grow"><b>{{ u.prenom }} {{ u.nom }}</b><small>{{ u.email }}</small><small>📞 {{ u.telephone }}</small></div>
              <div class="tags">@if (isNew(u)) { <em class="ui-pill" data-t="green">Nouveau</em> }@if (stat(u).confirmed >= 3) { <em class="ui-pill" data-t="amber">⭐ Fidèle</em> }</div>
            </header>
            <div class="sts">
              <div><b>{{ stat(u).count }}</b><small>Réservations</small></div>
              <div><b>{{ eur(stat(u).spent) }}</b><small>Dépensé</small></div>
              <div><b>{{ stat(u).last ? fd(stat(u).last!) : '—' }}</b><small>Dernière</small></div>
            </div>
            <div class="acts">
              <button type="button" class="ui-btn sm" (click)="open(u, 'docs')">📂 Documents</button>
              <button type="button" class="ui-btn ghost sm" (click)="open(u, 'res')">📅 Locations</button>
              @if (wa(u); as w) { <a class="ui-btn wa sm" [href]="w" target="_blank" rel="noopener" title="WhatsApp">💬</a> }
              <a class="ui-btn ghost sm" [href]="'mailto:' + u.email" title="E-mail">✉️</a>
            </div>
          </article>
        } @empty { <div class="ui-empty"><div>👥</div><p>Aucun client pour ce filtre.</p></div> }
      </div>
    }

    @if (selected(); as u) {
      <div class="drawer-overlay" (click)="selected.set(null)">
        <aside class="drawer" (click)="$event.stopPropagation()">
          <header class="dhead"><span class="av">{{ initials(u) }}</span>
            <div><b>{{ u.prenom }} {{ u.nom }}</b><br><small>{{ u.email }} · {{ u.telephone }}</small></div>
            <button class="x" (click)="selected.set(null)" aria-label="Fermer">✕</button></header>
          <div class="dbody">
            <div class="ui-seg dt" [style.--n]="2" [style.--idx]="tab() === 'docs' ? 0 : 1"><i></i>
              <button type="button" [class.on]="tab() === 'docs'" (click)="tab.set('docs')">📂 Documents</button>
              <button type="button" [class.on]="tab() === 'res'" (click)="tab.set('res')">📅 Locations ({{ stat(u).count }})</button>
            </div>
            @if (tab() === 'docs') { <app-client-docs [userId]="'' + u.id" mode="admin" /> }
            @else {
              @for (r of resOf(u); track r.id) {
                <button type="button" class="rr" (click)="goRes(r)">
                  <div class="grow"><b>{{ r.carName }}</b><small>{{ fd(r.dateDebut) }} → {{ fd(r.dateFin) }} · n°{{ r.id }}</small></div>
                  <b>{{ eur(r.prixTotal) }}</b><span [class]="'st ' + r.statut">{{ r.statut.replace('_', ' ') }}</span>
                </button>
              } @empty { <p class="muted">Aucune réservation.</p> }
            }
          </div>
        </aside>
      </div>
    }`,
  styles: [`
    .kp { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:14px; margin-bottom:16px; } .k { display:grid; gap:2px; padding:16px 18px; } .k small { color:var(--muted); font-weight:600; } .k b { font-size:1.6rem; }
    .tools { display:flex; flex-wrap:wrap; gap:12px; align-items:center; margin-bottom:18px; } .q { flex:1; min-width:220px; width:auto; } .sort { width:auto; min-width:170px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:18px; align-items:start; }
    .cl { display:grid; gap:14px; animation:fadeUp .4s var(--ease) backwards; animation-delay:calc(var(--i) * 30ms); }
    header { display:flex; align-items:flex-start; gap:12px; } .grow { flex:1; min-width:0; } header small, .rr small { display:block; color:var(--muted); overflow:hidden; text-overflow:ellipsis; } .tags { display:grid; gap:4px; justify-items:end; }
    .av { width:46px; height:46px; flex:none; display:grid; place-items:center; border-radius:50%; background:linear-gradient(135deg,var(--a1,#6366f1),var(--a2,#a855f7)); color:#fff; font:700 .85rem 'Inter'; }
    .sts { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; } .sts div { padding:10px; border-radius:14px; background:#f8fafc; text-align:center; } .sts b { display:block; font-size:1rem; } .sts small { color:var(--muted); font-size:.68rem; }
    .acts { display:flex; flex-wrap:wrap; gap:8px; } .dt { margin-bottom:14px; } .rr { width:100%; display:flex; align-items:center; gap:12px; padding:12px 14px; margin-bottom:8px; border:1px solid var(--line); border-radius:16px; background:#fff; cursor:pointer; text-align:left; font:inherit; color:inherit; transition:transform .25s var(--ease), border-color .25s; } .rr:hover { transform:translateX(4px); border-color:#c7d2fe; } .muted { color:var(--muted); }
  `]
})
export class AdminClientsComponent implements OnInit {
  private users = inject(UserService);
  private res = inject(ReservationService);
  private agency = inject(AgencyService);
  private router = inject(Router);
  eur = eur; fd = fmtDate; filters = FILTERS; sorts = SORTS;

  list = signal<User[] | null>(null); rows = signal<Res[]>([]);
  q = signal(''); filter = signal('ALL'); sort = signal('new');
  selected = signal<User | null>(null); tab = signal<'docs' | 'res'>('docs');
  fi = computed(() => this.filters.findIndex(f => f.k === this.filter()));

  clients = computed(() => (this.list() ?? []).filter(u => u.role === 'client'));
  private stats = computed(() => {
    const m = new Map<string, Stat>();
    for (const r of this.rows()) {
      const k = String(r.userId), s = m.get(k) ?? { count: 0, confirmed: 0, spent: 0, last: null };
      if (r.statut !== 'annulee') { s.count++; if (!s.last || r.dateDebut > s.last) s.last = r.dateDebut; }
      if (r.statut === 'confirmee') { s.confirmed++; s.spent += r.prixTotal ?? 0; }
      m.set(k, s);
    }
    return m;
  });
  stat = (u: User): Stat => this.stats().get(String(u.id)) ?? NONE;
  isNew = (u: User) => !!u.dateInscription && Date.now() - new Date(u.dateInscription).getTime() < 30 * 864e5;
  newCount = computed(() => this.clients().filter(u => this.isNew(u)).length);
  bookedCount = computed(() => this.clients().filter(u => this.stat(u).count > 0).length);
  private match = (u: User, k: string) => k === 'ALL' || (k === 'BOOKED' ? this.stat(u).count > 0 : k === 'NONE' ? this.stat(u).count === 0 : this.stat(u).confirmed >= 3);
  count = (k: string) => this.clients().filter(u => this.match(u, k)).length;

  shown = computed(() => {
    const q = this.q().trim().toLowerCase(), f = this.filter(), s = this.sort();
    const out = this.clients().filter(u => this.match(u, f) && (!q || `${u.nom} ${u.prenom} ${u.email} ${u.telephone}`.toLowerCase().includes(q)));
    return out.sort((a, b) => s === 'az' ? `${a.nom}${a.prenom}`.localeCompare(`${b.nom}${b.prenom}`) : s === 'res' ? this.stat(b).count - this.stat(a).count : s === 'spent' ? this.stat(b).spent - this.stat(a).spent : +b.id - +a.id);
  });

  ngOnInit() {
    this.agency.load();
    this.users.all().subscribe({ next: l => this.list.set(l), error: () => this.list.set([]) });
    this.res.getAll().subscribe({ next: l => this.rows.set(l as Res[]), error: () => {} });
  }
  initials(u: User) { return ((u.prenom?.[0] ?? '') + (u.nom?.[0] ?? '')).toUpperCase(); }
  open(u: User, t: 'docs' | 'res') { this.tab.set(t); this.selected.set(u); }
  resOf(u: User) { return this.rows().filter(r => String(r.userId) === String(u.id)).sort((a, b) => b.id - a.id); }
  goRes(r: Res) { this.selected.set(null); this.router.navigateByUrl(`/admin?tab=reservations&open=${r.id}`); }
  wa(u: User) { return u.telephone ? whatsappLink(u.telephone, this.agency.agency()?.countryCode ?? '', `Bonjour ${u.prenom}, `) : null; }
}