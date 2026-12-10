import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Debt } from '../../models/admin';
import { AgencyService } from '../../services/agency-service';
import { apiError } from '../../shared/api-error';
import { SpotDirective, TiltDirective } from '../../shared/cinematic';
import { fmtDate, iso, money } from '../../shared/format';
import { Modal3dComponent, TabStageComponent } from '../../shared/ui3d';
import { whatsappLink } from '../../shared/whatsapp';

interface Pay { id: number; amount: number; method: string; paidOn: string; note: string | null; recordedBy: string | null; }
interface PaySummary { reservationId: number; total: number; paid: number; remaining: number; dueDate: string; payments: Pay[]; }
const METHODS = [{ k: 'ESPECES', l: '💵 Espèces' }, { k: 'CARTE', l: '💳 Carte' }, { k: 'VIREMENT', l: '🏦 Virement' }, { k: 'CHEQUE', l: '🧾 Chèque' }, { k: 'AUTRE', l: '… Autre' }];

@Component({
  selector: 'app-admin-payments', standalone: true, imports: [TabStageComponent, Modal3dComponent, TiltDirective, SpotDirective],
  template: `
    <app-tab-stage icon="💳" title="Impayés et paiements" subtitle="Qui doit combien, depuis quand, et un clic pour relancer ou encaisser" />

    <div class="kp">
      <article class="ui-card k" [appTilt]="6" appSpot><small>Reste à encaisser</small><b>{{ money(totalRest()) }}</b></article>
      <article class="ui-card k" [appTilt]="6" appSpot><small>Dont en retard</small><b class="red">{{ money(lateRest()) }}</b></article>
      <article class="ui-card k" [appTilt]="6" appSpot><small>Dossiers</small><b>{{ all().length }}</b></article>
    </div>

    <div class="tools">
      <div class="ui-seg" [style.--n]="4" [style.--idx]="fi()"><i></i>@for (f of filters; track f.k) { <button type="button" [class.on]="filter() === f.k" (click)="filter.set(f.k)">{{ f.l }}</button> }</div>
      <input class="ui-in q" placeholder="🔍 Client, voiture, téléphone…" [value]="q()" (input)="q.set($any($event.target).value)">
    </div>

    @if (rows(); as list) {
      @for (d of list; track d.reservationId; let i = $index) {
        <article class="debt ui-card" [class.open]="open() === d.reservationId" [style.--i]="i">
          <div class="main" (click)="toggle(d)">
            <div class="who"><b>{{ d.client }}</b><small>{{ d.car }} · {{ fd(d.dateDebut) }} → {{ fd(d.dateFin) }}</small></div>
            <div class="prog" [attr.title]="money(d.paid) + ' payés sur ' + money(d.total)"><div class="tr"><i [style.width.%]="pctPaid(d)"></i></div><small>{{ money(d.paid) }} / {{ money(d.total) }}</small></div>
            <div class="rest"><strong>{{ money(d.remaining) }}</strong><em class="ui-pill" [attr.data-t]="d.late ? 'red' : d.paidStatus === 'PARTIAL' ? 'amber' : ''">{{ d.late ? d.lateDays + ' j de retard' : 'échéance ' + fd(d.dueDate) }}</em></div>
          </div>
          <div class="acts">
            <button type="button" class="ui-btn sm" (click)="pay(d)">💶 Encaisser</button>
            @if (settleId() === d.reservationId) { <button type="button" class="ui-btn green sm" (click)="settle(d)">Confirmer le solde</button><button type="button" class="ui-btn ghost sm" (click)="settleId.set(null)">Non</button> }
            @else { <button type="button" class="ui-btn green sm" (click)="settleId.set(d.reservationId)">✓ Solder</button> }
            @if (wa(d); as w) { <a class="ui-btn wa sm" [href]="w" target="_blank" rel="noopener">💬 Relancer</a> }
          </div>
          @if (open() === d.reservationId) {
            <div class="more">
              @if (sum(); as s) {
                <div class="due-edit"><label class="ui-lbl">Date d’échéance<input class="ui-in" type="date" [value]="s.dueDate" (change)="setDue(d, $any($event.target).value)"></label></div>
                <h4>Historique des paiements</h4>
                @for (p of s.payments; track p.id) { <div class="ph"><span>{{ fd(p.paidOn) }} · {{ p.method.toLowerCase() }}@if (p.note) { · {{ p.note }} }</span><b>{{ money(p.amount) }}</b><button type="button" class="x" (click)="del(p)" aria-label="Supprimer">🗑️</button></div>
                } @empty { <p class="muted">Aucun paiement enregistré.</p> }
              } @else { <div class="skeleton" style="height:70px"></div> }
            </div>
          }
        </article>
      } @empty { <div class="ui-empty"><div>🎉</div><p>Aucun impayé pour ce filtre.</p></div> }
    } @else { @for (n of [1, 2, 3]; track n) { <div class="skeleton" style="height:110px;margin-bottom:12px"></div> } }

    @if (target(); as t) {
      <app-modal3d title="Encaisser un paiement" width="460px" (closed)="target.set(null)">
        <p class="who2"><b>{{ t.client }}</b> · {{ t.car }}<br><small>Reste à payer : {{ money(t.remaining) }}</small></p>
        <label class="ui-lbl">Montant (€)<input class="ui-in" type="number" min="0.01" step="0.01" [max]="t.remaining" [value]="amount()" (input)="amount.set(+$any($event.target).value)"></label>
        <div class="ui-chips m">@for (m of methods; track m.k) { <button type="button" class="ui-chip" [class.on]="method() === m.k" (click)="method.set(m.k)">{{ m.l }}</button> }</div>
        <div class="ui-grid"><label class="ui-lbl">Date<input class="ui-in" type="date" [value]="paidOn()" (input)="paidOn.set($any($event.target).value)"></label><label class="ui-lbl">Note<input class="ui-in" maxlength="300" [value]="note()" (input)="note.set($any($event.target).value)"></label></div>
        @if (error()) { <p class="ui-err">{{ error() }}</p> }
        <div footer><button type="button" class="ui-btn ghost" (click)="target.set(null)">Annuler</button><button type="button" class="ui-btn green" [disabled]="busy() || amount() <= 0" (click)="save()">{{ busy() ? '…' : 'Enregistrer ' + money(amount()) }}</button></div>
      </app-modal3d>
    }`,
  styles: [`
    .kp { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:14px; margin-bottom:18px; } .k { display:grid; gap:2px; padding:18px; } .k small { color:var(--muted); font-weight:600; } .k b { font-size:1.7rem; } .k b.red { color:#dc2626; }
    .tools { display:flex; flex-wrap:wrap; gap:12px; align-items:center; margin-bottom:16px; } .q { flex:1; min-width:220px; width:auto; }
    .debt { padding:0; margin-bottom:12px; overflow:hidden; animation:fadeUp .45s var(--ease) backwards; animation-delay:calc(var(--i) * 50ms); transition:transform .4s var(--ease), box-shadow .4s; } @media (hover:hover) { .debt:hover { transform:perspective(1000px) translateY(-4px) rotateX(1deg); box-shadow:0 24px 50px rgba(79,70,229,.14); } } .debt.open { border-color:#c7d2fe; }
    .main { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) auto; gap:18px; align-items:center; padding:18px 20px 8px; cursor:pointer; } .who small, .prog small { display:block; color:var(--muted); }
    .tr { height:10px; margin-bottom:5px; border-radius:99px; background:#eef2ff; overflow:hidden; } .tr i { display:block; height:100%; border-radius:99px; background:linear-gradient(90deg,#10b981,#34d399); animation:fillx 1s var(--ease-cine) backwards; transform-origin:left; } @keyframes fillx { from { transform:scaleX(0); } }
    .rest { text-align:right; display:grid; gap:4px; justify-items:end; } .rest strong { font-size:1.35rem; color:#b91c1c; }
    .acts { display:flex; flex-wrap:wrap; gap:8px; padding:8px 20px 16px; } .more { padding:0 20px 18px; animation:fadeUp .35s var(--ease); } h4 { margin:12px 0 8px; font-size:.85rem; color:var(--muted); }
    .ph { display:flex; align-items:center; gap:12px; padding:8px 12px; margin-bottom:6px; border-radius:12px; background:#f8fafc; font-size:.85rem; } .ph span { flex:1; } .x { border:0; background:none; cursor:pointer; font-size:1rem; transition:transform .3s var(--ease); } .x:hover { transform:scale(1.25); }
    .who2 { margin:0 0 12px; } .who2 small { color:var(--muted); } .m { margin:12px 0; } .muted { color:var(--muted); }
    @media (max-width:800px) { .main { grid-template-columns:minmax(0,1fr); gap:10px; } .rest { text-align:left; justify-items:start; } }
  `]
})
export class AdminPaymentsComponent implements OnInit {
  private http = inject(HttpClient);
  private agency = inject(AgencyService);
  private api = environment.apiUrl + '/payments';
  money = money; fd = fmtDate; methods = METHODS;

  filters = [{ k: 'ALL', l: 'Tout' }, { k: 'UNPAID', l: 'Non payé' }, { k: 'PARTIAL', l: 'Partiel' }, { k: 'LATE', l: 'En retard' }];
  filter = signal('ALL'); q = signal('');
  fi = computed(() => this.filters.findIndex(f => f.k === this.filter()));
  all = signal<Debt[]>([]); rows = signal<(Debt & { dateDebut: string; dateFin: string; total: number; paid: number })[] | null>(null);
  totalRest = computed(() => this.all().reduce((a, d) => a + d.remaining, 0));
  lateRest = computed(() => this.all().filter(d => d.late).reduce((a, d) => a + d.remaining, 0));

  open = signal<number | null>(null); sum = signal<PaySummary | null>(null); settleId = signal<number | null>(null);
  target = signal<Debt | null>(null); amount = signal(0); method = signal('ESPECES'); paidOn = signal(iso(new Date())); note = signal('');
  busy = signal(false); error = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() { effect(() => { this.filter(); this.q(); clearTimeout(this.timer); this.timer = setTimeout(() => this.load(), 250); }); }
  ngOnInit() { this.agency.load(); }

  load() {
    this.http.get<any[]>(`${this.api}/unpaid`, { params: { filter: this.filter(), q: this.q() } }).subscribe({
      next: l => { this.rows.set(l); if (this.filter() === 'ALL' && !this.q()) this.all.set(l); }, error: () => this.rows.set([])
    });
    if (this.filter() !== 'ALL' || this.q()) this.http.get<Debt[]>(`${this.api}/unpaid`).subscribe({ next: l => this.all.set(l), error: () => {} });
  }
  pctPaid(d: any) { return d.total ? Math.round(100 * d.paid / d.total) : 0; }
  wa(d: Debt) { return d.phone ? whatsappLink(d.phone, this.agency.agency()?.countryCode ?? '', `Bonjour ${d.client}, il reste ${money(d.remaining)} à régler pour votre location (${d.car}). Merci !`) : null; }

  toggle(d: Debt) {
    if (this.open() === d.reservationId) { this.open.set(null); return; }
    this.open.set(d.reservationId); this.sum.set(null);
    this.http.get<PaySummary>(`${this.api}/reservation/${d.reservationId}`).subscribe({ next: s => this.sum.set(s) });
  }
  pay(d: Debt) { this.target.set(d); this.amount.set(d.remaining); this.method.set('ESPECES'); this.paidOn.set(iso(new Date())); this.note.set(''); this.error.set(''); }
  save() {
    const t = this.target(); if (!t) return;
    this.busy.set(true); this.error.set('');
    this.http.post(`${this.api}/reservation/${t.reservationId}`, { amount: this.amount(), method: this.method(), paidOn: this.paidOn(), note: this.note() || null }).subscribe({
      next: () => { this.busy.set(false); this.target.set(null); this.refresh(t.reservationId); },
      error: e => { this.busy.set(false); this.error.set(apiError(e, 'Paiement refusé')); }
    });
  }
  settle(d: Debt) { this.http.post(`${this.api}/reservation/${d.reservationId}/settle`, null).subscribe({ next: () => { this.settleId.set(null); this.refresh(d.reservationId); } }); }
  setDue(d: Debt, v: string) { if (v) this.http.put(`${this.api}/reservation/${d.reservationId}/due-date`, null, { params: { date: v } }).subscribe({ next: () => this.refresh(d.reservationId) }); }
  del(p: Pay) { const id = this.open(); this.http.delete(`${this.api}/${p.id}`).subscribe({ next: () => id && this.refresh(id) }); }
  private refresh(id: number) {
    this.load();
    if (this.open() === id) this.http.get<PaySummary>(`${this.api}/reservation/${id}`).subscribe({ next: s => this.sum.set(s) });
  }
}