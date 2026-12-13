import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AgencyService } from '../../services/agency-service';
import { CarService } from '../../services/car-service';
import { ReservationService } from '../../services/reservation-service';
import { saveBlob } from '../../shared/download';
import { fmtDate, iso } from '../../shared/format';
import { TabStageComponent } from '../../shared/ui3d';
import { whatsappLink } from '../../shared/whatsapp';
import { AdminBadges } from './admin-badges';
import { ReservationFileComponent } from './reservation-file/reservation-file';

interface Row { id: number; carName: string; carImage?: string | null; userId?: string | number; dateDebut: string; dateFin: string; prixTotal: number; remise?: number | null; statut: 'en_attente' | 'confirmee' | 'annulee'; extras?: string | null; promoCode?: string | null; }
interface U { id: number; prenom: string; nom: string; telephone: string; email: string; }

const STATUSES = [{ k: 'ALL', l: 'Toutes' }, { k: 'en_attente', l: 'En attente' }, { k: 'confirmee', l: 'Confirmées' }, { k: 'annulee', l: 'Annulées' }];
const WHENS = [{ k: 'ALL', l: 'Toutes dates' }, { k: 'NOW', l: 'En cours' }, { k: 'NEXT', l: 'À venir' }, { k: 'PAST', l: 'Terminées' }];
const DAYS = 21;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const startOfToday = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const eur = (v: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v ?? 0);

@Component({
  selector: 'app-admin-reservations', standalone: true, imports: [TabStageComponent, ReservationFileComponent],
  template: `
    <app-tab-stage icon="📅" title="Réservations" subtitle="Acceptez, suivez et ouvrez le dossier de chaque location">
      <div class="ui-seg vw" [style.--n]="2" [style.--idx]="view() === 'cards' ? 0 : 1"><i></i>
        <button type="button" [class.on]="view() === 'cards'" (click)="view.set('cards')">🗂️ Cartes</button>
        <button type="button" [class.on]="view() === 'plan'" (click)="view.set('plan')">📆 Planning</button>
      </div>
      <button type="button" class="ui-btn ghost" (click)="exportCsv()">⬇️ Excel (CSV)</button>
    </app-tab-stage>

    <div class="kp">
      <article class="ui-card k"><small>À traiter</small><b [class.red]="count('en_attente')">{{ count('en_attente') }}</b></article>
      <article class="ui-card k"><small>En cours</small><b>{{ nowCount() }}</b></article>
      <article class="ui-card k"><small>Chiffre confirmé</small><b>{{ eur(revenue()) }}</b></article>
    </div>

    <div class="tools">
      <div class="ui-seg" [style.--n]="4" [style.--idx]="si()"><i></i>
        @for (s of statuses; track s.k) { <button type="button" [class.on]="status() === s.k" (click)="status.set(s.k)">{{ s.l }} <em>{{ count(s.k) }}</em></button> }
      </div>
      <input class="ui-in q" placeholder="🔍 Voiture, client, n°…" [value]="q()" (input)="q.set($any($event.target).value)">
    </div>
    <div class="ui-chips w">@for (w of whens; track w.k) { <button type="button" class="ui-chip" [class.on]="when() === w.k" (click)="when.set(w.k)">{{ w.l }}</button> }</div>

    @if (view() === 'cards') {
      @for (r of shown(); track r.id; let i = $index) {
        <article class="rc ui-card" [attr.data-s]="r.statut" [style.--i]="i">
          <div class="th"><span>🚗</span>@if (r.carImage) { <img [src]="r.carImage" alt="" loading="lazy" (error)="$any($event.target).remove()"> }</div>
          <div class="mn">
            <div class="t"><b>{{ r.carName }}</b><span class="ui-pill" [attr.data-t]="tone(r)">{{ label(r) }}</span></div>
            <div class="cl">@if (client(r); as c) { 👤 {{ c.prenom }} {{ c.nom }} · {{ c.telephone }} } @else { 👤 Client n°{{ r.userId }} }</div>
            <div class="dt">📅 {{ fd(r.dateDebut) }} → {{ fd(r.dateFin) }} · {{ days(r) }} jour(s)@if (r.extras) { · ➕ {{ r.extras }} }@if (r.promoCode) { · 🏷️ {{ r.promoCode }} }</div>
          </div>
          <div class="pr"><b>{{ eur(r.prixTotal) }}</b>@if (r.remise) { <small>remise −{{ eur(r.remise) }}</small> }<small>n° {{ r.id }}</small></div>
          <div class="ac">
            <button type="button" class="ui-btn sm" (click)="open(r)">📁 Dossier</button>
            @if (r.statut === 'en_attente') { <button type="button" class="ui-btn green sm" [disabled]="busy() === r.id" (click)="setStatus(r, 'confirmee')">✅ Accepter</button> }
            @if (wa(r); as w) { <a class="ui-btn wa sm" [href]="w" target="_blank" rel="noopener" title="WhatsApp client">💬</a> }
            @if (r.statut !== 'annulee') {
              @if (cancelId() === r.id) { <button type="button" class="ui-btn red sm" [disabled]="busy() === r.id" (click)="setStatus(r, 'annulee')">Annuler ?</button><button type="button" class="ui-btn ghost sm" (click)="cancelId.set(null)">Non</button> }
              @else { <button type="button" class="ui-btn ghost sm" (click)="cancelId.set(r.id)" title="Annuler">✖</button> }
            }
          </div>
        </article>
      } @empty { <div class="ui-empty"><div>📭</div><p>Aucune réservation pour ce filtre.</p></div> }
    } @else {
      <div class="plan ui-card">
        <div class="pnav">
          <button type="button" class="ui-btn ghost sm" (click)="shift(-7)">‹</button>
          <button type="button" class="ui-btn ghost sm" (click)="off.set(0)">Aujourd’hui</button>
          <button type="button" class="ui-btn ghost sm" (click)="shift(7)">›</button>
          <b>{{ rangeLabel() }}</b>
        </div>
        <div class="scroll">
          <div class="prow head"><div class="lab"></div><div class="lane days">@for (d of plan().days; track d.iso) { <span [class.today]="d.today" [class.we]="d.we">{{ d.n }}<small>{{ d.dow }}</small></span> }</div></div>
          @for (c of plan().cars; track c.name) {
            <div class="prow"><div class="lab">{{ c.name }}</div>
              <div class="lane">@for (b of c.bars; track b.r.id) { <button type="button" class="bar" [attr.data-s]="b.r.statut" [style.left.%]="b.left" [style.width.%]="b.width" [title]="b.r.carName + ' · ' + fd(b.r.dateDebut) + ' → ' + fd(b.r.dateFin)" (click)="open(b.r)">{{ b.who }}</button> }</div>
            </div>
          } @empty { <p class="muted">Aucune voiture.</p> }
        </div>
        <p class="legend"><i class="a"></i> en attente <i class="g"></i> confirmée</p>
      </div>
    }

    @if (opened(); as r) { <app-reservation-file [reservation]="r" (closed)="close()" (changed)="load(); badges.refresh()" /> }`,
  styles: [`
    .kp { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:14px; margin-bottom:16px; } .k { display:grid; gap:2px; padding:16px 18px; } .k small { color:var(--muted); font-weight:600; } .k b { font-size:1.6rem; } .k b.red { color:#dc2626; }
    .tools { display:flex; flex-wrap:wrap; gap:12px; align-items:center; margin-bottom:10px; } .q { flex:1; min-width:220px; width:auto; } .ui-seg em { margin-left:4px; font-style:normal; color:var(--muted); font-size:.7rem; } .w { margin-bottom:16px; }
    .rc { display:grid; grid-template-columns:84px minmax(0,1fr) auto auto; gap:6px 18px; align-items:center; padding:14px 18px; margin-bottom:12px; animation:fadeUp .4s var(--ease) backwards; animation-delay:calc(var(--i) * 30ms); }
    .rc::after { content:''; position:absolute; left:0; top:16px; bottom:16px; width:4px; border-radius:0 4px 4px 0; background:#f59e0b; } .rc[data-s='confirmee']::after { background:#10b981; } .rc[data-s='annulee']::after { background:#ef4444; } .rc[data-s='annulee'] { opacity:.7; }
    .th { position:relative; width:84px; height:60px; display:grid; place-items:center; border-radius:14px; overflow:hidden; background:linear-gradient(135deg,#6366f1,#8b5cf6); font-size:1.5rem; } .th img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
    .mn { min-width:0; display:grid; gap:3px; } .t { display:flex; align-items:center; gap:10px; flex-wrap:wrap; } .cl { font-weight:600; font-size:.85rem; } .dt { color:var(--muted); font-size:.8rem; }
    .pr { text-align:right; display:grid; gap:1px; } .pr b { font-size:1.15rem; } .pr small { color:var(--muted); font-size:.7rem; } .ac { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; }
    .plan { padding:16px; } .pnav { display:flex; align-items:center; gap:8px; margin-bottom:12px; } .pnav b { margin-left:8px; } .scroll { overflow-x:auto; } .prow { display:grid; grid-template-columns:160px minmax(760px,1fr); gap:10px; align-items:center; padding:5px 0; }
    .lab { font-weight:600; font-size:.82rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .lane { position:relative; height:40px; border-radius:10px; background:repeating-linear-gradient(90deg, #f8fafc 0, #f8fafc calc(100% / 21 - 1px), #e5e9f0 calc(100% / 21 - 1px), #e5e9f0 calc(100% / 21)); }
    .lane.days { display:flex; background:none; height:46px; } .days span { flex:1; display:grid; place-items:center; font-weight:700; font-size:.8rem; border-radius:8px; } .days small { color:var(--muted); font-weight:500; font-size:.6rem; } .days .we { color:var(--muted); } .days .today { background:var(--primary); color:#fff; } .days .today small { color:#e0e7ff; }
    .bar { position:absolute; top:5px; bottom:5px; min-width:14px; padding:0 8px; border:0; border-radius:9px; cursor:pointer; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; color:#fff; font:600 .7rem 'Inter'; background:linear-gradient(135deg,#10b981,#059669); box-shadow:0 6px 14px rgba(16,185,129,.3); transition:transform .25s var(--ease); }
    .bar[data-s='en_attente'] { background:linear-gradient(135deg,#f59e0b,#d97706); box-shadow:0 6px 14px rgba(245,158,11,.3); } .bar:hover { transform:translateY(-2px); } .legend { margin:10px 0 0; color:var(--muted); font-size:.75rem; } .legend i { display:inline-block; width:10px; height:10px; margin:0 4px 0 12px; border-radius:3px; background:#10b981; } .legend i.a { background:#f59e0b; } .muted { color:var(--muted); }
    @media (max-width:900px) { .rc { grid-template-columns:70px minmax(0,1fr); } .pr { text-align:left; } .ac { justify-content:flex-start; grid-column:1 / -1; } }
  `]
})
export class AdminReservationsComponent implements OnInit {
  private http = inject(HttpClient);
  private res = inject(ReservationService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private agency = inject(AgencyService);
  private carSvc = inject(CarService);
  badges = inject(AdminBadges);
  private api = environment.apiUrl;

  statuses = STATUSES; whens = WHENS; eur = eur; fd = fmtDate;
  rows = signal<Row[]>([]); users = signal(new Map<string, U>());
  status = signal('ALL'); when = signal('ALL'); q = signal(''); view = signal<'cards' | 'plan'>('cards');
  busy = signal<number | null>(null); cancelId = signal<number | null>(null); off = signal(0);
  opened = signal<Row | null>(null); private openId: number | null = null;

  si = computed(() => this.statuses.findIndex(s => s.k === this.status()));
  count = (k: string) => k === 'ALL' ? this.rows().length : this.rows().filter(r => r.statut === k).length;
  phase(r: Row): 'PAST' | 'NOW' | 'NEXT' { const t = iso(new Date()); return r.dateFin < t ? 'PAST' : r.dateDebut <= t ? 'NOW' : 'NEXT'; }
  nowCount = computed(() => this.rows().filter(r => r.statut === 'confirmee' && this.phase(r) === 'NOW').length);
  revenue = computed(() => this.rows().filter(r => r.statut === 'confirmee').reduce((s, r) => s + (r.prixTotal ?? 0), 0));

  shown = computed(() => {
    const st = this.status(), w = this.when(), q = this.q().trim().toLowerCase();
    return this.rows().filter(r =>
      (st === 'ALL' || r.statut === st) && (w === 'ALL' || this.phase(r) === w) &&
      (!q || `${r.id} ${r.carName} ${this.nameOf(r)}`.toLowerCase().includes(q))
    ).sort((a, b) => b.id - a.id);
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(p => { this.openId = +(p.get('open') ?? 0) || null; this.syncOpen(); });
  }
  ngOnInit() {
    this.agency.load();
    if (!this.carSvc.cars().length) this.carSvc.getAllCars();
    this.load();
    this.http.get<U[]>(`${this.api}/users`).subscribe({ next: l => this.users.set(new Map(l.map(u => [String(u.id), u]))), error: () => {} });
  }
  load() { this.res.getAll().subscribe({ next: l => { this.rows.set(l as Row[]); this.syncOpen(); }, error: () => this.rows.set([]) }); }

  client(r: Row) { return this.users().get(String(r.userId)); }
  private nameOf(r: Row) { const c = this.client(r); return c ? `${c.prenom} ${c.nom} ${c.telephone}` : ''; }
  days(r: Row) { return Math.max(1, Math.round((new Date(r.dateFin).getTime() - new Date(r.dateDebut).getTime()) / 864e5)); }
  label(r: Row) { if (r.statut === 'annulee') return 'Annulée'; if (r.statut === 'en_attente') return 'En attente'; const p = this.phase(r); return p === 'NOW' ? 'En cours' : p === 'PAST' ? 'Terminée' : 'Confirmée'; }
  tone(r: Row) { return r.statut === 'annulee' ? 'red' : r.statut === 'en_attente' ? 'amber' : 'green'; }

  wa(r: Row) {
    const c = this.client(r); if (!c?.telephone) return null;
    const txt = r.statut === 'confirmee'
      ? `Bonjour ${c.prenom}, votre réservation n°${r.id} (${r.carName}, du ${r.dateDebut} au ${r.dateFin}) est confirmée ✅`
      : `Bonjour ${c.prenom}, nous avons bien reçu votre demande de réservation n°${r.id} (${r.carName}).`;
    return whatsappLink(c.telephone, this.agency.agency()?.countryCode ?? '', txt);
  }

  setStatus(r: Row, value: string) {
    this.busy.set(r.id);
    this.res.setStatus(r.id, value).subscribe({
      next: () => { this.busy.set(null); this.cancelId.set(null); this.load(); this.badges.refresh(); },
      error: () => this.busy.set(null)
    });
  }

  // ---- dossier hosted here, synced with ?open=ID --------------------------------------
  private syncOpen() { this.opened.set(this.openId ? this.rows().find(r => r.id === this.openId) ?? null : null); }
  open(r: Row) { this.router.navigate([], { relativeTo: this.route, queryParams: { open: r.id }, queryParamsHandling: 'merge', replaceUrl: true }); }
  close() { this.router.navigate([], { relativeTo: this.route, queryParams: { open: null }, queryParamsHandling: 'merge', replaceUrl: true }); }

  // ---- planning ---------------------------------------------------------------------
  shift(n: number) { this.off.update(v => v + n); }
  private start = computed(() => addDays(startOfToday(), this.off()));
  rangeLabel = computed(() => `${this.start().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} → ${addDays(this.start(), DAYS - 1).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`);
  plan = computed(() => {
    const start = this.start(), t = iso(new Date());
    const days = Array.from({ length: DAYS }, (_, i) => { const d = addDays(start, i); return { iso: iso(d), n: d.getDate(), dow: 'DLMMJVS'[d.getDay()], today: iso(d) === t, we: d.getDay() === 0 || d.getDay() === 6 }; });
    const idx = (s: string) => Math.round((new Date(s + 'T00:00').getTime() - start.getTime()) / 864e5);
    const map = new Map<string, { r: Row; left: number; width: number; who: string }[]>();
    for (const c of this.carSvc.cars()) map.set(`${c.marque} ${c.modele}`, []);
    for (const r of this.rows()) {
      if (r.statut === 'annulee') continue;
      const s = idx(r.dateDebut), e = idx(r.dateFin);
      if (e < 0 || s > DAYS - 1) continue;
      const l = Math.max(0, s), rg = Math.min(DAYS - 1, e);
      const list = map.get(r.carName) ?? []; map.set(r.carName, list);
      list.push({ r, left: l / DAYS * 100, width: (rg - l + 1) / DAYS * 100, who: this.client(r)?.prenom ?? '#' + r.id });
    }
    return { days, cars: [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, bars]) => ({ name, bars })) };
  });

  exportCsv() {
    const head = ['N°', 'Client', 'Téléphone', 'Voiture', 'Début', 'Fin', 'Jours', 'Total (€)', 'Statut'];
    const lines = this.shown().map(r => { const c = this.client(r); return [r.id, c ? `${c.prenom} ${c.nom}` : '', c?.telephone ?? '', r.carName, r.dateDebut, r.dateFin, this.days(r), r.prixTotal, this.label(r)].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'); });
    saveBlob(new Blob(['\ufeff' + [head.join(';'), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }), `reservations-${iso(new Date())}.csv`);
  }
}