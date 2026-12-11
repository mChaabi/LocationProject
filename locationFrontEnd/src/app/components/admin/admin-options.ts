import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { apiError } from '../../shared/api-error';
import { SpotDirective } from '../../shared/cinematic';
import { Modal3dComponent, SwitchComponent, TabStageComponent } from '../../shared/ui3d';

interface Opt { id: number; name: string; icon: string; price: number; description: string; category: 'EXTRA' | 'INSURANCE'; franchise: number | null; recommended: boolean; }
const EMOJIS = ['🛡️', '👑', '👶', '🧭', '📶', '🔌', '🧳', '🎿', '🧊', '🛞', '⛽', '📷', '🔑', '🚿', '✨'];

@Component({
  selector: 'app-admin-options', standalone: true, imports: [ReactiveFormsModule, TabStageComponent, Modal3dComponent, SwitchComponent, SpotDirective],
  template: `
    <app-tab-stage icon="➕" title="Options et assurances" subtitle="Ce que vos clients peuvent ajouter à leur location">
      <button type="button" class="ui-btn" (click)="add('EXTRA')">＋ Option</button>
      <button type="button" class="ui-btn green" (click)="add('INSURANCE')">🛡️ Assurance</button>
    </app-tab-stage>

    <h3 class="sec">🛡️ Assurances <em class="ui-pill">{{ ins().length }}</em></h3>
    <p class="note">L’assurance de base est incluse dans chaque location : sa franchise se règle dans <b>Fiches voitures</b>. Ici, les formules payantes que le client peut choisir.</p>
    <div class="grid">
      @for (o of ins(); track o.id; let i = $index) {
        <article class="opt3 ui-card ins" [class.rec]="o.recommended" appSpot [style.--i]="i">
          @if (o.recommended) { <em class="tag">★ Recommandé</em> }
          <span class="big">PICT.test(o.icon ?? '') ? o.icon : '✨'</span><h4>{{ o.name }}</h4><p>{{ o.description || 'Aucune description' }}</p>
          <div class="fr"><small>Franchise</small><b>{{ o.franchise == null ? '—' : o.franchise + ' €' }}</b></div>
          <div class="pr">+{{ o.price }} € <i>/jour</i></div>
          <div class="acts">@if (delId() === o.id) { <button type="button" class="ui-btn red sm" (click)="remove(o)">Supprimer ?</button><button type="button" class="ui-btn ghost sm" (click)="delId.set(null)">Non</button> } @else { <button type="button" class="ui-btn ghost sm" (click)="edit(o)">✏️ Modifier</button><button type="button" class="ui-btn ghost sm" (click)="delId.set(o.id)">🗑️</button> }</div>
        </article>
      } @empty { <div class="ui-empty"><div>🛡️</div><p>Aucune formule d’assurance.</p><button type="button" class="ui-btn" (click)="add('INSURANCE')">Créer la première</button></div> }
    </div>

    <h3 class="sec">🎒 Options et équipements <em class="ui-pill">{{ extras().length }}</em></h3>
    <div class="grid">
      @for (o of extras(); track o.id; let i = $index) {
        <article class="opt3 ui-card" appSpot [style.--i]="i">
          <span class="big">PICT.test(o.icon ?? '') ? o.icon : '✨'</span><h4>{{ o.name }}</h4><p>{{ o.description || 'Aucune description' }}</p>
          <div class="pr">+{{ o.price }} € <i>/jour</i></div>
          <div class="acts">@if (delId() === o.id) { <button type="button" class="ui-btn red sm" (click)="remove(o)">Supprimer ?</button><button type="button" class="ui-btn ghost sm" (click)="delId.set(null)">Non</button> } @else { <button type="button" class="ui-btn ghost sm" (click)="edit(o)">✏️ Modifier</button><button type="button" class="ui-btn ghost sm" (click)="delId.set(o.id)">🗑️</button> }</div>
        </article>
      } @empty { <div class="ui-empty"><div>🎒</div><p>Aucune option.</p><button type="button" class="ui-btn" (click)="add('EXTRA')">Créer la première</button></div> }
    </div>
    @if (error()) { <p class="ui-err">{{ error() }}</p> }

    @if (modal()) {
      <app-modal3d [title]="editId() ? 'Modifier' : form.value.category === 'INSURANCE' ? 'Nouvelle assurance' : 'Nouvelle option'" (closed)="modal.set(false)">
        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="ui-chips"><button type="button" class="ui-chip" [class.on]="form.value.category === 'EXTRA'" (click)="form.patchValue({ category: 'EXTRA' })">🎒 Option</button><button type="button" class="ui-chip" [class.on]="form.value.category === 'INSURANCE'" (click)="form.patchValue({ category: 'INSURANCE' })">🛡️ Assurance</button></div>
          <p class="ui-lbl">Icône</p><div class="ui-chips">@for (e of emojis; track e) { <button type="button" class="ui-chip em" [class.on]="form.value.icon === e" (click)="form.patchValue({ icon: e })">{{ e }}</button> }</div>
          <label class="ui-lbl">Nom<input class="ui-in" formControlName="name" [class.bad]="form.controls.name.touched && form.controls.name.invalid"></label>
          <label class="ui-lbl">Description affichée au client<textarea class="ui-in" rows="2" formControlName="description" maxlength="300"></textarea></label>
          <div class="ui-grid">
            <label class="ui-lbl">Prix par jour (€)<input class="ui-in" type="number" min="0" step="0.5" formControlName="price" [class.bad]="form.controls.price.touched && form.controls.price.invalid"></label>
            @if (form.value.category === 'INSURANCE') { <label class="ui-lbl">Franchise (€)<input class="ui-in" type="number" min="0" formControlName="franchise"></label> }
          </div>
          @if (form.value.category === 'INSURANCE') { <div class="rec-row"><div><b>★ Recommandé</b><small>Mis en avant dans la réservation</small></div><app-switch [on]="!!form.value.recommended" (toggled)="form.patchValue({ recommended: $event })" /></div> }
          @if (modalError()) { <p class="ui-err">{{ modalError() }}</p> }
        </form>
        <div footer><button type="button" class="ui-btn ghost" (click)="modal.set(false)">Annuler</button><button type="button" class="ui-btn" [disabled]="busy()" (click)="save()">{{ busy() ? '…' : 'Enregistrer' }}</button></div>
      </app-modal3d>
    }`,
  styles: [`
    .sec { display:flex; align-items:center; gap:10px; margin:26px 0 8px; } .note { margin:0 0 14px; color:var(--muted); font-size:.85rem; } .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:18px; }
    .opt3 { display:grid; gap:8px; align-content:start; padding:24px 20px 18px; animation:fadeUp .55s var(--ease) backwards; animation-delay:calc(var(--i) * 80ms); } .opt3.rec { border-color:var(--a1,#6366f1); box-shadow:0 22px 50px color-mix(in srgb, var(--a1,#6366f1) 22%, transparent); }
    .big { width:62px; height:62px; display:grid; place-items:center; border-radius:20px; font-size:1.9rem; background:linear-gradient(135deg, color-mix(in srgb, var(--a1,#6366f1) 16%, #fff), color-mix(in srgb, var(--a2,#a855f7) 16%, #fff)); animation:bob 4s ease-in-out infinite; }
    @keyframes bob { 50% { transform:translateY(-5px) rotate(-4deg); } } h4 { margin:4px 0 0; font-size:1.1rem; } p { margin:0; color:var(--muted); font-size:.83rem; line-height:1.45; min-height:2.4em; }
    .fr { padding:10px 12px; border-radius:12px; background:#f1f5f9; } .fr small { display:block; color:var(--muted); font-size:.7rem; } .fr b { font-size:1.3rem; } .pr { color:var(--a1,#4f46e5); font:800 1.2rem 'Inter'; } .pr i { color:var(--muted); font:500 .72rem 'Inter'; font-style:normal; }
    .tag { position:absolute; top:-11px; left:16px; padding:3px 11px; border-radius:99px; color:#fff; font:700 .66rem 'Inter'; font-style:normal; background:linear-gradient(135deg,#f59e0b,#ef4444); box-shadow:0 6px 14px rgba(239,68,68,.35); }
    .acts { display:flex; gap:8px; margin-top:6px; } form { display:grid; gap:12px; } .em { padding:7px 10px; font-size:1.1rem; } .rec-row { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border-radius:14px; background:#fffbeb; } .rec-row small { display:block; color:var(--muted); }
  `]
})
export class AdminOptionsComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private api = environment.apiUrl + '/options';
  emojis = EMOJIS;
  items = signal<Opt[]>([]);
  ins = computed(() => this.items().filter(o => o.category === 'INSURANCE'));
  extras = computed(() => this.items().filter(o => o.category !== 'INSURANCE'));
  modal = signal(false); editId = signal<number | null>(null); busy = signal(false); error = signal(''); modalError = signal(''); delId = signal<number | null>(null);
  form = this.fb.group({ category: ['EXTRA' as 'EXTRA' | 'INSURANCE'], icon: ['✨'], name: ['', Validators.required], description: [''], price: [null as number | null, [Validators.required, Validators.min(0.5)]], franchise: [null as number | null], recommended: [false] });

private readonly PICT = /\p{Extended_Pictographic}/u;
emoji(o: Opt) { return o.icon && this.PICT.test(o.icon) ? o.icon : o.category === 'INSURANCE' ? '🛡️' : '🎒'; }

  ngOnInit() { this.load(); }
  load() { this.http.get<Opt[]>(this.api).subscribe({ next: l => this.items.set(l), error: e => this.error.set(apiError(e, 'Chargement impossible')) }); }
  add(cat: 'EXTRA' | 'INSURANCE') { this.editId.set(null); this.modalError.set(''); this.form.reset({ category: cat, icon: cat === 'INSURANCE' ? '🛡️' : '✨', name: '', description: '', price: null, franchise: null, recommended: false }); this.modal.set(true); }
  edit(o: Opt) { this.editId.set(o.id); this.modalError.set(''); this.form.reset({ category: o.category ?? 'EXTRA', icon: o.icon, name: o.name, description: o.description ?? '', price: o.price, franchise: o.franchise, recommended: !!o.recommended }); this.modal.set(true); }
  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue(), ins = v.category === 'INSURANCE';
    const body = { ...v, price: +v.price!, franchise: ins ? v.franchise : null, recommended: ins && !!v.recommended };
    const id = this.editId();
    this.busy.set(true); this.modalError.set('');
    (id ? this.http.put(`${this.api}/${id}`, body) : this.http.post(this.api, body)).subscribe({
      next: () => { this.busy.set(false); this.modal.set(false); this.load(); },
      error: e => { this.busy.set(false); this.modalError.set(apiError(e, 'Enregistrement impossible')); }
    });
  }
  remove(o: Opt) { this.http.delete(`${this.api}/${o.id}`).subscribe({ next: () => { this.delId.set(null); this.load(); }, error: e => this.error.set(apiError(e, 'Suppression impossible')) }); }
}