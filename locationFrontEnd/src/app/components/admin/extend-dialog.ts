import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Quote, Rental } from '../../models/admin';
import { apiError } from '../../shared/api-error';
import { fmtDate, money } from '../../shared/format';
import { PortalDirective } from '../../shared/portal';

@Component({
  selector: 'app-extend-dialog', standalone: true,
  hostDirectives: [PortalDirective],
  template: `
    <div class="scrim" (click)="closed.emit()"></div>
    <div class="dlg" role="dialog" aria-modal="true">
      <header><h3>Prolonger la location</h3><small>{{ rental().car }} · {{ rental().client }}</small></header>
      <div class="stepper">
        <button type="button" (click)="set(days() - 1)" [disabled]="days() <= 1">−</button>
        <div><b>{{ days() }}</b><small>jour(s) en plus</small></div>
        <button type="button" (click)="set(days() + 1)" [disabled]="days() >= 60">+</button>
      </div>
      <div class="chips">@for (d of [1, 2, 3, 7]; track d) { <button type="button" [class.on]="days() === d" (click)="set(d)">+{{ d }} j</button> }</div>

      @if (q(); as q) {
        <dl>
          <div><dt>Retour actuel</dt><dd>{{ fmt(q.currentEnd) }}</dd></div>
          <div><dt>Nouveau retour</dt><dd class="new">{{ fmt(q.newEnd) }}</dd></div>
          <div><dt>Tarif par jour</dt><dd><input type="number" min="0" [value]="price() ?? q.pricePerDay" (change)="setPrice($any($event.target).value)"> €</dd></div>
          <div><dt>Supplément</dt><dd>{{ money(q.extraPrice) }}</dd></div>
          <div class="tot"><dt>Nouveau total</dt><dd>{{ money(q.newTotal) }}</dd></div>
        </dl>
        <p class="state" [class.ok]="q.available">{{ q.available ? '✅ Voiture disponible sur cette période' : '⛔ ' + q.reason }}</p>
      } @else if (!err()) { <div class="skeleton" style="height:190px"></div> }
      @if (err()) { <p class="state">⛔ {{ err() }}</p> }

      <footer>
        <button type="button" class="ghost" (click)="closed.emit()">Annuler</button>
        <button type="button" class="btn" [disabled]="!q()?.available || busy()" (click)="apply()">{{ busy() ? 'Enregistrement…' : 'Confirmer la prolongation' }}</button>
      </footer>
    </div>`,
  styles: [`
    .scrim { position:fixed; inset:0; z-index:4000; background:rgba(5,8,18,.6); backdrop-filter:blur(6px); animation:fadeIn .3s both; }
    .dlg { position:fixed; z-index:4001; left:50%; top:50%; width:min(440px, 94vw); transform:translate(-50%,-50%); padding:24px; background:#fff; border-radius:26px; box-shadow:0 50px 100px rgba(0,0,0,.45); animation:dlg .5s var(--ease-cine); }
    @keyframes dlg { from { opacity:0; transform:translate(-50%,-46%) scale(.92); } } h3 { margin:0; } header small { color:var(--muted); }
    .stepper { display:flex; align-items:center; justify-content:center; gap:26px; margin:20px 0 12px; } .stepper button { width:52px; height:52px; border:0; border-radius:50%; background:#eef2ff; color:#4338ca; cursor:pointer; font-size:1.6rem; transition:transform .25s var(--ease), background .25s; }
    .stepper button:hover:not(:disabled) { background:#e0e7ff; transform:scale(1.12); } .stepper button:disabled { opacity:.35; } .stepper div { text-align:center; } .stepper b { display:block; font-size:2.6rem; line-height:1; } .stepper small { color:var(--muted); }
    .chips { display:flex; justify-content:center; gap:8px; margin-bottom:16px; } .chips button { padding:7px 14px; border:1.5px solid var(--line); border-radius:99px; background:#fff; cursor:pointer; font:600 .78rem 'Inter'; transition:all .25s var(--ease); } .chips button.on { background:var(--primary); border-color:var(--primary); color:#fff; }
    dl { margin:0; display:grid; gap:8px; } dl div { display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-radius:12px; background:#f8fafc; } dt { color:var(--muted); font-size:.85rem; } dd { margin:0; font-weight:700; } .new { color:var(--primary); }
    dd input { width:76px; padding:5px 8px; border:2px solid var(--line); border-radius:8px; font:700 .9rem 'Inter'; text-align:right; } .tot { background:#eef2ff; } .tot dd { font-size:1.2rem; color:#3730a3; }
    .state { margin:12px 0 0; padding:10px 14px; border-radius:12px; background:#fee2e2; color:#b91c1c; font-size:.85rem; font-weight:600; } .state.ok { background:#d1fae5; color:#047857; }
    footer { display:flex; justify-content:flex-end; gap:10px; margin-top:18px; } .ghost { padding:12px 18px; border:1.5px solid var(--line); border-radius:12px; background:#fff; cursor:pointer; font:600 .85rem 'Inter'; }
  `]
})
export class ExtendDialogComponent implements OnInit {
  rental = input.required<Rental>();
  closed = output<void>(); done = output<void>();
  private http = inject(HttpClient);
  private api = environment.apiUrl;
  money = money; fmt = fmtDate;
  days = signal(1); price = signal<number | null>(null);
  q = signal<Quote | null>(null); err = signal(''); busy = signal(false);

  ngOnInit() { this.load(); }
  set(d: number) { this.days.set(Math.min(60, Math.max(1, d))); this.load(); }
  setPrice(v: string) { this.price.set(v === '' ? null : Math.max(0, +v)); this.load(); }
  private load() {
    this.err.set('');
    const params: Record<string, string> = { days: String(this.days()) };
    if (this.price() !== null) params['price'] = String(this.price());
    this.http.get<Quote>(`${this.api}/reservations/${this.rental().id}/extend/quote`, { params }).subscribe({ next: q => this.q.set(q), error: e => { this.q.set(null); this.err.set(apiError(e, 'Calcul impossible')); } });
  }
  apply() {
    this.busy.set(true);
    this.http.post(`${this.api}/reservations/${this.rental().id}/extend`, { days: this.days(), pricePerDay: this.price() }).subscribe({
      next: () => { this.busy.set(false); this.done.emit(); },
      error: e => { this.busy.set(false); this.err.set(apiError(e, 'Prolongation impossible')); }
    });
  }
}