import { Component, OnInit, inject, signal } from '@angular/core';
import { CarAlert } from '../../models/car-sheet';
import { CarSheetService } from '../../services/car-sheet-service';

@Component({
  selector: 'app-car-alerts', standalone: true,
  template: `
    <section class="box">
      <h3>⏰ À renouveler</h3>
      @if (alerts() === null) { <div class="sk"></div> }
      @else if (alerts()!.length === 0) { <p class="ok">✅ Assurances et contrôles techniques à jour.</p> }
      @else {
        @for (a of alerts(); track a.carId + a.kind; let i = $index) {
          <div class="row" [attr.data-late]="a.daysLeft < 0" [style.--i]="i">
            <span class="ico">{{ a.kind === 'ASSURANCE' ? '🛡️' : '🔧' }}</span>
            <div class="grow"><b>{{ a.car }}</b><small>{{ a.kind === 'ASSURANCE' ? 'Assurance' : 'Contrôle technique' }} · {{ a.date }}</small></div>
            <em>{{ a.daysLeft < 0 ? 'Expirée' : a.daysLeft === 0 ? 'Aujourd’hui' : 'Dans ' + a.daysLeft + ' j' }}</em>
          </div>
        }
      }
    </section>`,
  styles: [`
    .box { margin-top:22px; padding:22px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow); animation:fadeUp .6s var(--ease) backwards; }
    .box h3 { margin:0 0 14px; } .ok { margin:0; color:#047857; font-weight:600; } .grow { flex:1; min-width:0; }
    .row { display:flex; align-items:center; gap:14px; padding:12px; margin-bottom:8px; border-radius:14px; background:#fffbeb; animation:fadeUp .4s var(--ease) backwards; animation-delay:calc(var(--i) * 70ms);
      transition:transform .3s var(--ease), box-shadow .3s; }
    .row[data-late='true'] { background:#fef2f2; } .row:hover { transform:translateX(5px); box-shadow:0 10px 22px rgba(15,23,42,.08); }
    .ico { font-size:1.4rem; } small { display:block; color:var(--muted); }
    em { padding:4px 10px; border-radius:99px; background:#fef3c7; color:#b45309; font:700 .72rem 'Inter'; font-style:normal; }
    .row[data-late='true'] em { background:#fee2e2; color:#b91c1c; animation:blink 1.6s infinite; } @keyframes blink { 50% { opacity:.55; } }
    .sk { height:60px; border-radius:14px; background:linear-gradient(90deg,#eceef6 25%,#f6f7fb 50%,#eceef6 75%); background-size:200% 100%; animation:sh 1.4s infinite; } @keyframes sh { to { background-position:-200% 0; } }
  `]
})
export class CarAlertsComponent implements OnInit {
  private sheets = inject(CarSheetService);
  alerts = signal<CarAlert[] | null>(null);
  ngOnInit() { this.sheets.alerts().subscribe({ next: a => this.alerts.set(a), error: () => this.alerts.set([]) }); }
}