import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { of, switchMap } from 'rxjs';
import { CarAlert } from '../../models/car-sheet';
import { CarSheetService } from '../../services/car-sheet-service';
import { CarService } from '../../services/car-service';
import { apiError } from '../../shared/api-error';
import { Modal3dComponent, SwitchComponent, TabStageComponent } from '../../shared/ui3d';
import { CarMediaComponent } from './car-media/car-media';

interface CarRow { id: string; marque: string; modele: string; typeBoite: string; couleur: string; annee: number; prixJournalier: number; disponible: boolean; imageUrL?: string; logoMarqueUrL?: string; }
type Tab = 'infos' | 'papiers' | 'photos';
const EMPTY_SHEET = { carburant: null, places: null, portes: null, bagages: null, puissance: null, kmInclus: null, description: null, equipements: [], typeAssurance: null, franchise: null, assureur: null, numeroPolice: null, assuranceExpire: null, controleExpire: null, immatriculation: null, kilometrage: null };
const FILTERS = [{ k: 'ALL', l: 'Toutes' }, { k: 'ON', l: 'Disponibles' }, { k: 'OFF', l: 'Indisponibles' }];

@Component({
  selector: 'app-admin-cars', standalone: true, imports: [ReactiveFormsModule, TabStageComponent, Modal3dComponent, SwitchComponent, CarMediaComponent],
  template: `
    <app-tab-stage icon="🚗" title="Voitures" subtitle="Votre flotte, ses papiers et ses photos">
      <button type="button" class="ui-btn" (click)="add()">＋ Ajouter une voiture</button>
    </app-tab-stage>

    <div class="tools">
      <input class="ui-in q" placeholder="🔍 Marque, modèle, couleur…" [value]="q()" (input)="q.set($any($event.target).value)">
      <div class="ui-seg" [style.--n]="3" [style.--idx]="fi()"><i></i>@for (f of filters; track f.k) { <button type="button" [class.on]="filter() === f.k" (click)="filter.set(f.k)">{{ f.l }}</button> }</div>
    </div>

    <div class="grid">
      @for (c of shown(); track c.id; let i = $index) {
        <article class="car ui-card" [style.--i]="i">
          <div class="ph"><span class="ini">{{ c.marque[0] }}</span>@if (c.imageUrL) { <img [src]="c.imageUrL" [alt]="c.modele" loading="lazy" (error)="$any($event.target).remove()"> }
            <em class="st" [class.off]="!c.disponible">{{ c.disponible ? 'Disponible' : 'Indisponible' }}</em>
            @if (alertOf(c); as a) { <em class="al">⚠️ {{ a }}</em> }
          </div>
          <div class="bd">
            <small>{{ c.marque }}</small><h3>{{ c.modele }}</h3>
            <div class="chips"><span>⚙️ {{ c.typeBoite }}</span><span>🎨 {{ c.couleur }}</span><span>📅 {{ c.annee }}</span></div>
            <div class="l2"><b class="pr">{{ c.prixJournalier }}€ <i>/jour</i></b><app-switch [on]="c.disponible" (toggled)="setAvail(c, $event)" /></div>
            <div class="acts">
              <button type="button" class="ui-btn sm" (click)="edit(c)">✏️ Modifier</button>
              <button type="button" class="ui-btn ghost sm" (click)="mediaCar.set(c)" title="Photos">📷</button>
              <button type="button" class="ui-btn ghost sm" (click)="dup(c)" title="Dupliquer">⧉</button>
              @if (delId() === c.id) { <button type="button" class="ui-btn red sm" (click)="remove(c)">Supprimer ?</button><button type="button" class="ui-btn ghost sm" (click)="delId.set(null)">Non</button> }
              @else { <button type="button" class="ui-btn ghost sm" (click)="delId.set(c.id)" title="Supprimer">🗑️</button> }
            </div>
          </div>
        </article>
      } @empty { <div class="ui-empty"><div>🚗</div><p>Aucune voiture.</p><button type="button" class="ui-btn" (click)="add()">Ajouter la première</button></div> }
    </div>
    @if (error()) { <p class="ui-err">{{ error() }}</p> }

    @if (modal()) {
      <app-modal3d [title]="editing() ? 'Modifier ' + editing()!.marque + ' ' + editing()!.modele : 'Nouvelle voiture'" width="700px" (closed)="modal.set(false)">
        <div class="ui-seg tabs" [style.--n]="3" [style.--idx]="ti()"><i></i>
          <button type="button" [class.on]="tab() === 'infos'" (click)="tab.set('infos')">🚗 Infos</button>
          <button type="button" [class.on]="tab() === 'papiers'" (click)="tab.set('papiers')">📄 Papiers</button>
          <button type="button" [class.on]="tab() === 'photos'" (click)="tab.set('photos')">📷 Photos</button>
        </div>

        @switch (tab()) {
          @case ('infos') {
            <form [formGroup]="form" class="fm">
              <div class="ui-grid"><label class="ui-lbl">Marque<input class="ui-in" formControlName="marque" [class.bad]="form.controls.marque.touched && form.controls.marque.invalid"></label><label class="ui-lbl">Modèle<input class="ui-in" formControlName="modele" [class.bad]="form.controls.modele.touched && form.controls.modele.invalid"></label></div>
              <div class="ui-grid">
                <label class="ui-lbl">Boîte<select class="ui-in" formControlName="typeBoite"><option value="automatique">Automatique</option><option value="manuelle">Manuelle</option></select></label>
                <label class="ui-lbl">Couleur<input class="ui-in" formControlName="couleur"></label>
                <label class="ui-lbl">Année<input class="ui-in" type="number" formControlName="annee"></label>
                <label class="ui-lbl">Prix par jour (€)<input class="ui-in" type="number" min="1" formControlName="prixJournalier"></label>
              </div>
              <label class="ui-lbl">Photo principale (URL)<input class="ui-in" formControlName="imageUrL" placeholder="https://… ou ajoutez des photos dans l’onglet Photos"></label>
              <div class="rec"><div><b>Disponible à la réservation</b><small>Désactivez-la pour la retirer du site</small></div><app-switch [on]="!!form.value.disponible" (toggled)="form.patchValue({ disponible: $event })" /></div>
            </form>
          }
          @case ('papiers') {
            @if (sheetLoading()) { <div class="skeleton" style="height:200px"></div> } @else {
              <form [formGroup]="papers" class="fm">
                <p class="hint">Ces informations sont internes : jamais visibles par les clients.</p>
                <div class="ui-grid"><label class="ui-lbl">Immatriculation<input class="ui-in" formControlName="immatriculation" placeholder="12345-A-6" maxlength="20"></label><label class="ui-lbl">Kilométrage actuel<input class="ui-in" type="number" min="0" formControlName="kilometrage"></label></div>
                <div class="ui-grid"><label class="ui-lbl">Assureur<input class="ui-in" formControlName="assureur"></label><label class="ui-lbl">N° de police<input class="ui-in" formControlName="numeroPolice"></label></div>
                <div class="ui-grid"><label class="ui-lbl">Fin d’assurance<input class="ui-in" type="date" formControlName="assuranceExpire"></label><label class="ui-lbl">Fin de visite technique<input class="ui-in" type="date" formControlName="controleExpire"></label></div>
                <div class="ui-grid"><label class="ui-lbl">Assurance de base (niveau)<input class="ui-in" formControlName="typeAssurance" placeholder="Tous risques"></label><label class="ui-lbl">Franchise (€)<input class="ui-in" type="number" min="0" formControlName="franchise"></label></div>
                <p class="hint">Vous serez alerté 30 jours avant l’expiration, sur le tableau de bord et dans la cloche.</p>
              </form>
            }
          }
          @case ('photos') {
            <div class="phs">
              @if (form.value.imageUrL) { <img [src]="form.value.imageUrL" alt="" class="cov" (error)="$any($event.target).remove()"> }
              @if (editing()) { <p>Photos et vidéos de la voiture : la première devient la couverture sur le site.</p><button type="button" class="ui-btn" (click)="mediaCar.set(editing())">📷 Gérer les photos et vidéos</button> }
              @else { <p class="hint">Enregistrez d’abord la voiture, puis ajoutez ses photos.</p> }
            </div>
          }
        }
        @if (modalError()) { <p class="ui-err">{{ modalError() }}</p> }
        <div footer><button type="button" class="ui-btn ghost" (click)="modal.set(false)">Annuler</button><button type="button" class="ui-btn" [disabled]="busy()" (click)="save()">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</button></div>
      </app-modal3d>
    }
    @if (mediaCar(); as mc) { <app-car-media [car]="$any(mc)" (closed)="mediaCar.set(null)" /> }`,
  styles: [`
    .tools { display:flex; flex-wrap:wrap; gap:12px; align-items:center; margin-bottom:16px; } .q { flex:1; min-width:220px; width:auto; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(290px,1fr)); gap:18px; }
    .car { padding:0; overflow:hidden; animation:fadeUp .45s var(--ease) backwards; animation-delay:calc(var(--i) * 40ms); }
    .ph { position:relative; height:170px; display:grid; place-items:center; background:linear-gradient(135deg,var(--a1,#4f46e5),var(--a2,#7c3aed)); color:#fff; font:800 3rem 'Inter'; } .ph img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
    .st, .al { position:absolute; padding:4px 11px; border-radius:99px; font:700 .68rem 'Inter'; font-style:normal; } .st { top:12px; left:12px; background:#10b981; color:#fff; } .st.off { background:#64748b; } .al { bottom:12px; left:12px; background:#fef3c7; color:#92400e; }
    .bd { display:grid; gap:8px; padding:16px 18px 18px; } .bd small { color:var(--muted); text-transform:uppercase; letter-spacing:.08em; font-size:.68rem; } h3 { margin:-4px 0 0; font-size:1.2rem; }
    .chips { display:flex; flex-wrap:wrap; gap:6px; } .chips span { padding:4px 10px; border-radius:99px; background:#f1f5f9; font:600 .72rem 'Inter'; }
    .l2 { display:flex; align-items:center; justify-content:space-between; } .pr { font-size:1.35rem; color:var(--a1,#4f46e5); } .pr i { color:var(--muted); font:500 .72rem 'Inter'; font-style:normal; } .acts { display:flex; flex-wrap:wrap; gap:8px; }
    .tabs { margin-bottom:14px; } .fm { display:grid; gap:12px; } .hint { margin:0; color:var(--muted); font-size:.8rem; } .rec { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border-radius:14px; background:#f8fafc; } .rec small { display:block; color:var(--muted); }
    .phs { display:grid; gap:12px; justify-items:start; } .cov { width:100%; max-height:220px; object-fit:cover; border-radius:16px; }
  `]
})
export class AdminCarsComponent implements OnInit {
  private carSvc = inject(CarService);
  private sheets = inject(CarSheetService);
  private fb = inject(FormBuilder);
  filters = FILTERS;

  cars = computed(() => this.carSvc.cars() as unknown as CarRow[]);
  q = signal(''); filter = signal('ALL'); fi = computed(() => this.filters.findIndex(f => f.k === this.filter()));
  shown = computed(() => {
    const q = this.q().trim().toLowerCase(), f = this.filter();
    return this.cars().filter(c => (f === 'ALL' || (f === 'ON') === c.disponible) && (!q || `${c.marque} ${c.modele} ${c.couleur}`.toLowerCase().includes(q)));
  });
  alerts = signal<CarAlert[]>([]);
  alertOf(c: CarRow) {
    const a = this.alerts().filter(x => x.carId === c.id).sort((x, y) => x.daysLeft - y.daysLeft)[0];
    return a ? `${a.kind === 'ASSURANCE' ? 'Assurance' : 'Visite technique'} : ${a.daysLeft < 0 ? 'expirée' : a.daysLeft + ' j'}` : '';
  }

  modal = signal(false); tab = signal<Tab>('infos'); ti = computed(() => (['infos', 'papiers', 'photos'] as Tab[]).indexOf(this.tab()));
  editing = signal<CarRow | null>(null); mediaCar = signal<CarRow | null>(null);
  busy = signal(false); error = signal(''); modalError = signal(''); delId = signal<string | null>(null);
  sheet = signal<any>(null); sheetLoading = signal(false); private sheetTouched = false; private loadingSheet = false;

  form = this.fb.nonNullable.group({
    marque: ['', Validators.required], modele: ['', Validators.required], typeBoite: ['automatique'], couleur: [''],
    annee: [2024, [Validators.required, Validators.min(1990)]], prixJournalier: [50, [Validators.required, Validators.min(1)]],
    imageUrL: [''], disponible: [true]
  });
  papers = this.fb.group({ immatriculation: [''], kilometrage: [null as number | null], typeAssurance: [''], franchise: [null as number | null], assureur: [''], numeroPolice: [''], assuranceExpire: [''], controleExpire: [''] });

  constructor() { this.papers.valueChanges.subscribe(() => { if (!this.loadingSheet) this.sheetTouched = true; }); }
  ngOnInit() { if (!this.cars().length) this.carSvc.getAllCars(); this.loadAlerts(); }
  loadAlerts() { this.sheets.alerts().subscribe({ next: l => this.alerts.set(l), error: () => {} }); }

  add() {
    this.editing.set(null); this.tab.set('infos'); this.modalError.set(''); this.sheet.set(null); this.sheetTouched = false;
    this.form.reset({ marque: '', modele: '', typeBoite: 'automatique', couleur: '', annee: new Date().getFullYear(), prixJournalier: 50, imageUrL: '', disponible: true });
    this.resetPapers({});
    this.modal.set(true);
  }
  edit(c: CarRow) {
    this.editing.set(c); this.tab.set('infos'); this.modalError.set(''); this.sheetTouched = false;
    this.form.reset({ marque: c.marque, modele: c.modele, typeBoite: c.typeBoite, couleur: c.couleur ?? '', annee: c.annee, prixJournalier: c.prixJournalier, imageUrL: c.imageUrL ?? '', disponible: c.disponible });
    this.sheetLoading.set(true); this.resetPapers({});
    this.sheets.full(c.id).subscribe({
      next: s => { this.sheet.set(s); this.resetPapers(s); this.sheetLoading.set(false); },
      error: () => { this.sheet.set(null); this.sheetLoading.set(false); }
    });
    this.modal.set(true);
  }
  private resetPapers(s: any) {
    this.loadingSheet = true;
    this.papers.reset({ immatriculation: s.immatriculation ?? '', kilometrage: s.kilometrage ?? null, typeAssurance: s.typeAssurance ?? '', franchise: s.franchise ?? null, assureur: s.assureur ?? '', numeroPolice: s.numeroPolice ?? '', assuranceExpire: s.assuranceExpire ?? '', controleExpire: s.controleExpire ?? '' });
    this.loadingSheet = false;
  }
  /** the server replaces the whole sheet: start from what is stored so photos specs and equipment are never wiped */
  private sheetBody() {
    const p = this.papers.getRawValue(), base = this.sheet() ?? EMPTY_SHEET;
    const n = (v: any) => v === null || v === '' || v === undefined ? null : +v;
    const s = (v: any) => (v ?? '').toString().trim() || null;
    return { ...base, immatriculation: s(p.immatriculation), kilometrage: n(p.kilometrage), typeAssurance: s(p.typeAssurance), franchise: n(p.franchise), assureur: s(p.assureur), numeroPolice: s(p.numeroPolice), assuranceExpire: s(p.assuranceExpire), controleExpire: s(p.controleExpire), equipements: base.equipements ?? [] };
  }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); this.tab.set('infos'); this.modalError.set('Complétez la marque, le modèle, l’année et le prix.'); return; }
    const cur = this.editing(), body: any = { ...(cur ?? {}), ...this.form.getRawValue() };
    if (!cur) delete body.id;
    this.busy.set(true); this.modalError.set('');
    const req$ = cur ? this.carSvc.update(cur.id as any, body) : this.carSvc.create(body);
    req$.pipe(switchMap((saved: any) => {
      const id = cur?.id ?? saved?.id;
      return this.sheetTouched && id ? this.sheets.save(id, this.sheetBody() as any) : of(null);
    })).subscribe({
      next: () => { this.busy.set(false); this.modal.set(false); this.carSvc.getAllCars(); this.loadAlerts(); },
      error: e => { this.busy.set(false); this.modalError.set(apiError(e, 'Enregistrement impossible')); }
    });
  }

  setAvail(c: CarRow, on: boolean) { this.carSvc.update(c.id as any, { ...c, disponible: on } as any).subscribe({ error: e => this.error.set(apiError(e, 'Modification impossible')) }); }
  dup(c: CarRow) { const { id, ...rest } = c; this.carSvc.create({ ...rest, modele: `${c.modele} (copie)`, disponible: false } as any).subscribe({ error: e => this.error.set(apiError(e, 'Duplication impossible')) }); }
  remove(c: CarRow) { this.carSvc.remove(c.id as any).subscribe({ next: () => { this.delId.set(null); this.loadAlerts(); }, error: e => { this.delId.set(null); this.error.set(apiError(e, 'Suppression impossible (la voiture a peut-être des réservations)')); } }); }
}