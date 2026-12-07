import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { CarSheet } from '../../models/car-sheet';
import { AgencyService } from '../../services/agency-service';
import { CarSheetService } from '../../services/car-sheet-service';
import { FUEL_ICON, fr, iconOf } from '../../shared/equipment';
import { OptionService } from '../../services/option';

interface Tile { icon: string; label: string; value: string | number; }
interface Plan { name: string; icon: string; price: number; franchise: number | null; description: string; base: boolean; recommended: boolean; }

@Component({
  selector: 'app-car-info', standalone: true,
  template: `
    @if (sheet(); as s) {
      @if (tiles().length) {
        <h3 class="sec">Fiche technique</h3>
        <div class="tiles">
          @for (t of tiles(); track t.label; let i = $index) {
            <div class="tile" [style.--i]="i"><span class="ti">{{ t.icon }}</span><b>{{ t.value }}</b><i>{{ t.label }}</i></div>
          }
        </div>
      }
      @if (s.description) { <p class="desc">{{ s.description }}</p> }
      @if (s.equipements.length) {
        <h3 class="sec">Équipements</h3>
        <div class="eq">@for (e of s.equipements; track e; let i = $index) { <span [style.--i]="i">{{ icon(e) }} {{ e }}</span> }</div>
      }
    }

    <h3 class="sec">Assurance et garanties</h3>
    <div class="plans">
      @for (p of plans(); track p.name; let i = $index) {
        <div class="plan" [class.base]="p.base" [class.rec]="p.recommended" [style.--i]="i">
          @if (p.recommended) { <em class="tag">Recommandé</em> }
          <span class="ico">{{ p.icon }}</span><b>{{ p.name }}</b>
          <small>{{ p.description }}</small>
          <span class="fr">Franchise <b>{{ fr(p.franchise) }}</b></span>
          <span class="pr">{{ p.base ? 'Incluse' : '+' + p.price + '€' }} @if (!p.base) { <i>/jour</i> }</span>
        </div>
      }
    </div>
    <p class="hint">La franchise est le montant maximum qui reste à votre charge en cas de dommage. Vous choisissez votre niveau à l’étape « Options ».</p>

    <ul class="terms">
      <li>🛣️ {{ km() }}</li>
      @if (deposit() !== null) { <li>🔐 Dépôt de garantie : {{ deposit() }} €, restitué après contrôle du véhicule</li> }
      <li>🪪 Permis de conduire valide et pièce d’identité à présenter à la remise des clés</li>
    </ul>`,
  styles: [`
    .sec { margin:28px 0 12px; }
    .tiles { display:grid; grid-template-columns:repeat(auto-fit,minmax(120px,1fr)); gap:12px; }
    .tile { display:grid; gap:2px; justify-items:center; padding:16px 10px; text-align:center; background:var(--card); border:1px solid var(--line); border-radius:18px;
      animation:rise .5s var(--ease) backwards; animation-delay:calc(var(--i) * 70ms); transition:transform .35s var(--ease), box-shadow .35s, border-color .3s; }
    .ti { font-size:1.6rem; transition:transform .4s var(--ease); } .tile b { font-size:1.05rem; }
    .tile i { color:var(--muted); font-size:.72rem; font-style:normal; text-transform:uppercase; letter-spacing:.05em; }
    @media (hover:hover) { .tile:hover { transform:translateY(-5px); border-color:#c7d2fe; box-shadow:0 16px 34px rgba(79,70,229,.14); } .tile:hover .ti { transform:scale(1.25) rotate(-6deg); } }
    .desc { margin:18px 0 0; color:#475569; line-height:1.7; }
    .eq { display:flex; flex-wrap:wrap; gap:8px; }
    .eq span { padding:8px 14px; border-radius:99px; background:#eef2ff; color:#3730a3; font:600 .82rem 'Inter'; animation:rise .4s var(--ease) backwards; animation-delay:calc(var(--i) * 40ms);
      transition:transform .3s var(--ease), background .3s, color .3s; }
    @media (hover:hover) { .eq span:hover { transform:translateY(-3px) scale(1.05); background:var(--primary); color:#fff; } }
    .plans { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:14px; }
    .plan { position:relative; display:grid; gap:6px; align-content:start; padding:20px 18px; background:var(--card); border:2px solid var(--line); border-radius:20px;
      animation:rise .5s var(--ease) backwards; animation-delay:calc(var(--i) * 90ms); transition:transform .4s var(--ease), box-shadow .4s, border-color .3s; }
    .plan.base { background:linear-gradient(180deg,#f0fdf9,#fff); border-color:#a7f3d0; } .plan.rec { border-color:var(--primary); box-shadow:0 18px 40px rgba(79,70,229,.16); }
    @media (hover:hover) { .plan:hover { transform:translateY(-6px); box-shadow:0 24px 48px rgba(79,70,229,.18); } }
    .plan .ico { font-size:1.8rem; } .plan small { min-height:2.6em; color:var(--muted); line-height:1.4; }
    .fr { padding:10px 12px; border-radius:12px; background:#f1f5f9; color:#475569; font-size:.78rem; } .fr b { display:block; color:var(--ink); font-size:1.25rem; }
    .pr { font:800 1.1rem 'Inter'; color:var(--primary); } .plan.base .pr { color:#047857; } .pr i { color:var(--muted); font:500 .7rem 'Inter'; font-style:normal; }
    .tag { position:absolute; top:-11px; left:16px; padding:3px 10px; border-radius:99px; color:#fff; font:700 .66rem 'Inter'; font-style:normal; background:linear-gradient(135deg,#f59e0b,#ef4444); }
    .hint { margin:12px 0 0; color:var(--muted); font-size:.8rem; }
    .terms { display:grid; gap:8px; margin:18px 0 0; padding:0; list-style:none; color:#475569; font-size:.88rem; }
    @keyframes rise { from { opacity:0; transform:translateY(16px); } }
  `]
})
export class CarInfoComponent implements OnInit {
  carId = input.required<string>();
  private sheets = inject(CarSheetService);
  private optService = inject(OptionService);
  private agencySvc = inject(AgencyService);
  fr = fr; icon = iconOf;

  sheet = signal<CarSheet | null>(null);
  deposit = computed(() => this.agencySvc.agency()?.deposit ?? null);
  km = computed(() => { const k = this.sheet()?.kmInclus; return k ? `${k} km par jour inclus` : 'Kilométrage illimité'; });

  tiles = computed<Tile[]>(() => {
    const s = this.sheet(); if (!s) return [];
    const t: (Tile | false | null)[] = [
      !!s.carburant && { icon: FUEL_ICON[s.carburant] ?? '⛽', label: 'Carburant', value: s.carburant },
      !!s.places && { icon: '👥', label: 'Places', value: s.places! },
      !!s.portes && { icon: '🚪', label: 'Portes', value: s.portes! },
      s.bagages !== null && { icon: '🧳', label: 'Valises', value: s.bagages },
      !!s.puissance && { icon: '⚡', label: 'Puissance', value: s.puissance + ' ch' }
    ];
    return t.filter((x): x is Tile => !!x);
  });

  plans = computed<Plan[]>(() => {
    const s = this.sheet();
    const base: Plan = {
      name: s?.typeAssurance || 'Assurance de base',
      icon: '🛡️',
      price: 0,
      franchise: s?.franchise ?? null,
      description: 'Incluse dans chaque location.',
      base: true,
      recommended: false,
    };

    const insuranceOptions = this.optService
      .options()
      .filter((o) => (o as { category?: string; type?: string }).category === 'INSURANCE');

    const packs: Plan[] = insuranceOptions.map((o, idx) => ({
      name: o.name,
      icon: o.icon || '🛡️',
      price: o.price,
      franchise: (o as { franchise?: number | null }).franchise ?? null,
      description: o.description ?? '',
      base: false,
      recommended: idx === 0, // or: Boolean((o as { recommended?: boolean }).recommended)
    }));

    return [base, ...packs];
  });
  ngOnInit() {
    this.optService.load(); this.agencySvc.load();
    this.sheets.publicSheet(this.carId()).subscribe({ next: s => this.sheet.set(s), error: () => this.sheet.set(null) });
  }
}