import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CarSheetFull } from '../../models/car-sheet';
import { CarService } from '../../services/car-service';
import { CarSheetService } from '../../services/car-sheet-service';
import { apiError } from '../../shared/api-error';
import { EQUIPMENTS, FUELS } from '../../shared/equipment';

@Component({
  selector: 'app-admin-car-sheets', standalone: true, imports: [ReactiveFormsModule],
  template: `
    <section class="wrap">
      <aside class="list">
        @for (c of cars(); track c.id; let i = $index) {
          <button type="button" class="car" [class.on]="selected() === '' + c.id" [style.--i]="i" (click)="select('' + c.id)">
            <span class="th">@if (c.imageUrL) { <img [src]="c.imageUrL" alt=""> } @else { {{ c.marque[0] }} }</span>
            <span class="nm"><b>{{ c.marque }} {{ c.modele }}</b><small>{{ c.annee }}</small></span>
          </button>
        }
      </aside>

      @if (selected()) {
        <div class="editor">
          <header>
            <div class="ringbox">
              <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" class="bg"/><circle cx="32" cy="32" r="26" class="fg" [attr.stroke-dashoffset]="163.4 * (1 - pct() / 100)"/></svg>
              <b>{{ pct() }}%</b>
            </div>
            <div class="grow"><h2>Fiche voiture</h2><small>Plus la fiche est complète, plus le client est rassuré.</small></div>
            <button type="button" class="save" [class.ok]="saved()" [disabled]="saving()" (click)="save()">{{ saving() ? 'Enregistrement…' : saved() ? '✓ Enregistré' : 'Enregistrer' }}</button>
          </header>
          @if (error()) { <p class="err">{{ error() }}</p> }

          <form [formGroup]="form">
            <div class="acc" [class.open]="open() === 'specs'">
              <button type="button" class="head" (click)="toggle('specs')"><span>⚙️ Caractéristiques</span><i>⌄</i></button>
              <div class="body"><div class="inner">
                <div class="grid">
                  <label class="f"><span>Carburant</span><select formControlName="carburant"><option [ngValue]="null">—</option>@for (f of fuels; track f) { <option [value]="f">{{ f }}</option> }</select></label>
                  <label class="f"><span>Places</span><input type="number" formControlName="places" min="1" max="99"></label>
                  <label class="f"><span>Portes</span><input type="number" formControlName="portes" min="1" max="9"></label>
                  <label class="f"><span>Valises</span><input type="number" formControlName="bagages" min="0" max="20"></label>
                  <label class="f"><span>Puissance (ch)</span><input type="number" formControlName="puissance" min="1"></label>
                  <label class="f"><span>Km inclus / jour (vide = illimité)</span><input type="number" formControlName="kmInclus" min="0"></label>
                </div>
                <label class="f"><span>Description affichée au client</span><textarea rows="4" formControlName="description" maxlength="2000"></textarea></label>
              </div></div>
            </div>

            <div class="acc" [class.open]="open() === 'equip'">
              <button type="button" class="head" (click)="toggle('equip')"><span>🧰 Équipements <em>{{ eq().length }}</em></span><i>⌄</i></button>
              <div class="body"><div class="inner">
                <div class="chips">
                  @for (e of presets; track e.name) { <button type="button" class="chip" [class.on]="eq().includes(e.name)" (click)="toggleEq(e.name)">{{ e.icon }} {{ e.name }}</button> }
                  @for (e of customEq(); track e) { <button type="button" class="chip on" (click)="toggleEq(e)">✔️ {{ e }} ✕</button> }
                </div>
                <input #custom class="add" placeholder="Autre équipement… (Entrée pour ajouter)" (keydown.enter)="addCustom(custom); $event.preventDefault()">
              </div></div>
            </div>

            <div class="acc" [class.open]="open() === 'ins'">
              <button type="button" class="head" (click)="toggle('ins')"><span>🛡️ Assurance (visible par le client)</span><i>⌄</i></button>
              <div class="body"><div class="inner"><div class="grid">
                <label class="f"><span>Type d’assurance</span><input formControlName="typeAssurance" placeholder="Tous risques"></label>
                <label class="f"><span>Franchise de base (€)</span><input type="number" formControlName="franchise" min="0"></label>
              </div></div></div>
            </div>

            <div class="acc priv" [class.open]="open() === 'papers'">
              <button type="button" class="head" (click)="toggle('papers')"><span>🔒 Papiers internes <em>admin seulement</em></span><i>⌄</i></button>
              <div class="body"><div class="inner"><div class="grid">
                <label class="f"><span>Assureur</span><input formControlName="assureur"></label>
                <label class="f"><span>N° de police</span><input formControlName="numeroPolice"></label>
                <label class="f"><span>Assurance valable jusqu’au</span><input type="date" formControlName="assuranceExpire">
                  @if (state(v().assuranceExpire); as st) { <em class="pill" [attr.data-s]="st">{{ labels[st] }}</em> }</label>
                <label class="f"><span>Contrôle technique jusqu’au</span><input type="date" formControlName="controleExpire">
                  @if (state(v().controleExpire); as st) { <em class="pill" [attr.data-s]="st">{{ labels[st] }}</em> }</label>
              </div></div></div>
            </div>
          </form>
        </div>
      } @else { <div class="empty"><div>📋</div><p>Choisissez une voiture pour compléter sa fiche.</p></div> }
    </section>`,
  styles: [`
    .wrap { display:grid; grid-template-columns:260px minmax(0,1fr); gap:20px; align-items:start; }
    .list { display:grid; gap:10px; } .grow { flex:1; min-width:0; }
    .car { display:flex; align-items:center; gap:12px; padding:10px; text-align:left; cursor:pointer; background:var(--card); border:2px solid var(--line); border-radius:16px; font:inherit; color:var(--ink);
      animation:fadeUp .5s var(--ease) backwards; animation-delay:calc(var(--i) * 60ms); transition:transform .3s var(--ease), border-color .3s, box-shadow .3s; }
    @media (hover:hover) { .car:hover { transform:translateX(5px); border-color:#c7d2fe; } } .car.on { border-color:var(--primary); box-shadow:0 12px 28px rgba(79,70,229,.18); }
    .th { width:54px; height:42px; flex:none; display:grid; place-items:center; overflow:hidden; border-radius:10px; background:#e0e7ff; font-weight:800; } .th img { width:100%; height:100%; object-fit:cover; }
    .nm b { display:block; font-size:.9rem; } .nm small { color:var(--muted); }
    .editor { padding:22px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow); animation:fadeUp .5s var(--ease) backwards; }
    header { display:flex; align-items:center; gap:16px; flex-wrap:wrap; margin-bottom:14px; } header h2 { margin:0; } header small { color:var(--muted); }
    .ringbox { position:relative; width:64px; height:64px; flex:none; } .ringbox svg { width:100%; height:100%; transform:rotate(-90deg); } .ringbox circle { fill:none; stroke-width:6; }
    .bg { stroke:#e2e8f0; } .fg { stroke:var(--primary); stroke-linecap:round; stroke-dasharray:163.4; transition:stroke-dashoffset .9s var(--ease); }
    .ringbox b { position:absolute; inset:0; display:grid; place-items:center; font:800 .8rem 'Inter'; }
    .save { padding:12px 22px; border:0; border-radius:12px; cursor:pointer; color:#fff; font:700 .9rem 'Inter'; background:linear-gradient(135deg,var(--primary),var(--primary-2)); transition:transform .25s var(--ease), box-shadow .25s, background .3s; }
    .save:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 12px 26px rgba(79,70,229,.35); } .save.ok { background:#10b981; } .save:disabled { opacity:.7; }
    .err { color:var(--danger); }
    .acc { margin-bottom:10px; border:1px solid var(--line); border-radius:16px; overflow:hidden; transition:border-color .3s, box-shadow .3s; } .acc.open { border-color:#c7d2fe; box-shadow:0 10px 26px rgba(79,70,229,.08); }
    .acc.priv.open { border-color:#fcd34d; }
    .head { width:100%; display:flex; justify-content:space-between; align-items:center; padding:16px 18px; border:0; background:none; cursor:pointer; color:var(--ink); font:700 .95rem 'Inter'; }
    .head em { margin-left:8px; padding:2px 8px; border-radius:99px; background:#eef2ff; color:#3730a3; font:600 .68rem 'Inter'; font-style:normal; }
    .head i { font-style:normal; font-size:1.3rem; transition:transform .4s var(--ease); } .acc.open .head i { transform:rotate(180deg); }
    .body { display:grid; grid-template-rows:0fr; transition:grid-template-rows .5s var(--ease); } .acc.open .body { grid-template-rows:1fr; }
    .inner { overflow:hidden; padding:0 18px; } .acc.open .inner { padding-bottom:18px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; margin-bottom:12px; }
    .f { display:grid; gap:6px; font:600 .75rem 'Inter'; color:var(--muted); }
    .f input, .f select, .f textarea, .add { width:100%; min-width:0; padding:12px; border:2px solid var(--line); border-radius:12px; background:#fff; color:var(--ink); font:500 16px 'Inter'; transition:border-color .3s, box-shadow .3s; }
    .f input:focus, .f select:focus, .f textarea:focus, .add:focus { border-color:var(--primary); box-shadow:0 0 0 4px rgba(79,70,229,.1); outline:0; }
    .chips { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
    .chip { padding:9px 14px; border:1.5px solid var(--line); border-radius:99px; background:#fff; cursor:pointer; font:600 .8rem 'Inter'; transition:all .3s var(--ease); }
    @media (hover:hover) { .chip:hover { transform:translateY(-2px); border-color:#c7d2fe; background:#f5f7ff; } }
    .chip.on { background:var(--primary); border-color:var(--primary); color:#fff; box-shadow:0 8px 18px rgba(79,70,229,.3); animation:pop .35s var(--ease); }
    .pill { justify-self:start; padding:3px 10px; border-radius:99px; font:700 .68rem 'Inter'; font-style:normal; }
    .pill[data-s='ok'] { background:#d1fae5; color:#047857; } .pill[data-s='soon'] { background:#fef3c7; color:#b45309; } .pill[data-s='expired'] { background:#fee2e2; color:#b91c1c; animation:pulse 1.6s infinite; }
    .empty { padding:60px 20px; text-align:center; color:var(--muted); border:2px dashed var(--line); border-radius:var(--radius); } .empty div { font-size:3rem; }
    @keyframes pop { 0% { transform:scale(.8); } 60% { transform:scale(1.12); } } @keyframes pulse { 50% { opacity:.55; } }
    @media (max-width:900px) { .wrap { grid-template-columns:minmax(0,1fr); } .list { display:flex; overflow-x:auto; padding-bottom:6px; } .car { flex:none; } }
  `]
})
export class AdminCarSheetsComponent implements OnInit {
  private carService = inject(CarService);
  private sheets = inject(CarSheetService);
  cars = this.carService.cars;
  presets = EQUIPMENTS; fuels = FUELS;
  labels = { ok: '✅ Valide', soon: '⚠️ Bientôt à renouveler', expired: '⛔ Expirée' };

  selected = signal<string | null>(null);
  private currentSheet: CarSheetFull | null = null;
  open = signal<'specs' | 'equip' | 'ins' | 'papers'>('specs');
  eq = signal<string[]>([]);
  saving = signal(false); saved = signal(false); error = signal('');

  form = inject(FormBuilder).group({
    carburant: [null as string | null], places: [null as number | null], portes: [null as number | null], bagages: [null as number | null],
    puissance: [null as number | null], kmInclus: [null as number | null], description: [null as string | null],
    typeAssurance: [null as string | null], franchise: [null as number | null],
    assureur: [null as string | null], numeroPolice: [null as string | null], assuranceExpire: [null as string | null], controleExpire: [null as string | null]
  });
  v = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  customEq = computed(() => this.eq().filter(e => !this.presets.some(p => p.name === e)));
  pct = computed(() => {
    const v = this.v();
    const f = [v.carburant, v.places, v.portes, v.bagages, v.puissance, v.kmInclus, v.description, v.typeAssurance, v.franchise, v.assureur, v.numeroPolice, v.assuranceExpire, v.controleExpire];
    const filled = f.filter(x => x !== null && x !== undefined && String(x).trim() !== '').length + (this.eq().length ? 1 : 0);
    return Math.round(100 * filled / (f.length + 1));
  });

  ngOnInit() { if (!this.cars().length) this.carService.getAllCars(); }
  toggle(k: 'specs' | 'equip' | 'ins' | 'papers') { this.open.set(this.open() === k ? 'specs' : k); }
  toggleEq(n: string) { this.eq.update(l => l.includes(n) ? l.filter(x => x !== n) : [...l, n]); }
  addCustom(el: HTMLInputElement) { const n = el.value.trim(); if (n && !this.eq().includes(n)) this.eq.update(l => [...l, n]); el.value = ''; }

  state(d: string | null | undefined): '' | 'ok' | 'soon' | 'expired' {
    if (!d) return '';
    const days = Math.round((+new Date(d + 'T00:00') - Date.now()) / 864e5);
    return days < 0 ? 'expired' : days <= 30 ? 'soon' : 'ok';
  }

  select(id: string) {
    this.selected.set(id); this.currentSheet = null; this.saved.set(false); this.error.set(''); this.open.set('specs');
    this.sheets.full(id).subscribe({
      next: s => { this.currentSheet = s; this.form.reset(); this.form.patchValue(s); this.eq.set([...(s.equipements ?? [])]); },
      error: e => this.error.set(apiError(e, 'Chargement impossible'))
    });
  }

  save() {
    const id = this.selected(); if (!id) return;
    this.saving.set(true); this.error.set(''); this.saved.set(false);
    const v = this.form.getRawValue();
    const body: CarSheetFull = { ...this.currentSheet!, ...v, equipements: this.eq(),
      description: v.description?.trim() || null, carburant: v.carburant || null, typeAssurance: v.typeAssurance?.trim() || null,
      assureur: v.assureur?.trim() || null, numeroPolice: v.numeroPolice?.trim() || null,
      assuranceExpire: v.assuranceExpire || null, controleExpire: v.controleExpire || null };
    this.sheets.save(id, body).subscribe({
      next: () => { this.saving.set(false); this.saved.set(true); setTimeout(() => this.saved.set(false), 2200); },
      error: e => { this.saving.set(false); this.error.set(apiError(e, 'Enregistrement impossible')); }
    });
  }
}