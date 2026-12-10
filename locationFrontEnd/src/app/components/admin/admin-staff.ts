import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { apiError } from '../../shared/api-error';
import { TiltDirective } from '../../shared/cinematic';
import { PERMS } from '../../shared/perm';
import { Modal3dComponent, SwitchComponent, TabStageComponent } from '../../shared/ui3d';

interface Staff { id: number; nom: string; prenom: string; email: string; telephone: string; permissions: string[]; }
const PRESETS = [
  { l: '🛎️ Réception', p: ['MANAGE_RESERVATIONS', 'MANAGE_CONTRACTS', 'MANAGE_MESSAGES'] },
  { l: '🧮 Comptable', p: ['MANAGE_PAYMENTS', 'VIEW_FINANCES', 'MANAGE_MAINTENANCE'] },
  { l: '🔧 Flotte', p: ['MANAGE_CARS', 'MANAGE_MAINTENANCE'] },
  { l: '🚫 Aucun droit', p: [] as string[] }
];

@Component({
  selector: 'app-admin-staff', standalone: true, imports: [ReactiveFormsModule, TabStageComponent, Modal3dComponent, SwitchComponent, TiltDirective],
  template: `
    <app-tab-stage icon="🛡️" title="Équipe et droits" subtitle="Chaque collaborateur ne voit que ce que vous activez">
      <button type="button" class="ui-btn" (click)="openNew()">＋ Ajouter un collaborateur</button>
    </app-tab-stage>
    <p class="info">👑 Vous êtes le <b>propriétaire</b> : vous avez tous les droits. Un changement s’applique à la prochaine connexion du collaborateur.</p>

    <div class="grid">
      @for (s of staff(); track s.id; let i = $index) {
        <article class="ui-card st" [appTilt]="2" [style.--i]="i">
          <header>
            <span class="av">{{ ini(s) }}</span><div class="grow"><b>{{ s.prenom }} {{ s.nom }}</b><small>{{ s.email }}</small></div>
            @if (delId() === s.id) { <button type="button" class="ui-btn red sm" (click)="remove(s)">Supprimer ?</button><button type="button" class="ui-btn ghost sm" (click)="delId.set(null)">Non</button> }
            @else { <button type="button" class="ui-btn ghost sm" (click)="delId.set(s.id)">🗑️</button> }
          </header>
          <div class="ui-chips pre">@for (p of presets; track p.l) { <button type="button" class="ui-chip" (click)="apply(s, p.p)">{{ p.l }}</button> }</div>
          <ul>
            @for (p of perms; track p.key) {
              <li [class.on]="has(s, p.key)"><div><b>{{ p.icon }} {{ p.label }}</b><small>{{ p.desc }}</small></div><app-switch [on]="has(s, p.key)" [disabled]="busy() === s.id" (toggled)="toggle(s, p.key, $event)" /></li>
            }
          </ul>
          @if (saved() === s.id) { <p class="saved">✓ Enregistré. Actif à la prochaine connexion.</p> }
        </article>
      } @empty { <div class="ui-empty"><div>👥</div><p>Aucun collaborateur pour le moment.</p><button type="button" class="ui-btn" (click)="openNew()">Ajouter le premier</button></div> }
    </div>
    @if (error()) { <p class="ui-err">{{ error() }}</p> }

    @if (modal()) {
      <app-modal3d title="Nouveau collaborateur" width="560px" (closed)="modal.set(false)">
        <form [formGroup]="form" (ngSubmit)="create()">
          <div class="ui-grid"><label class="ui-lbl">Prénom<input class="ui-in" formControlName="prenom"></label><label class="ui-lbl">Nom<input class="ui-in" formControlName="nom"></label></div>
          <div class="ui-grid"><label class="ui-lbl">E-mail<input class="ui-in" type="email" formControlName="email"></label><label class="ui-lbl">Téléphone<input class="ui-in" type="tel" formControlName="telephone"></label></div>
          <label class="ui-lbl">Mot de passe (8 caractères min.)<div class="pw"><input class="ui-in" formControlName="password"><button type="button" class="ui-btn ghost sm" (click)="gen()">🎲 Générer</button></div></label>
          <p class="ui-lbl">Droits de départ</p>
          <div class="ui-chips">@for (p of presets; track p.l) { <button type="button" class="ui-chip" [class.on]="same(newPerms(), p.p)" (click)="newPerms.set(p.p)">{{ p.l }}</button> }</div>
          @if (formError()) { <p class="ui-err">{{ formError() }}</p> }
        </form>
        <div footer><button type="button" class="ui-btn ghost" (click)="modal.set(false)">Annuler</button><button type="button" class="ui-btn" [disabled]="busy() === -1" (click)="create()">{{ busy() === -1 ? '…' : 'Créer le compte' }}</button></div>
      </app-modal3d>
    }`,
  styles: [`
    .info { margin:0 0 18px; padding:12px 16px; border-radius:14px; background:#eef2ff; color:#3730a3; font-size:.88rem; } .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(340px,1fr)); gap:18px; align-items:start; }
    .st { display:grid; gap:12px; animation:fadeUp .6s var(--ease) backwards; animation-delay:calc(var(--i) * 90ms); } header { display:flex; align-items:center; gap:12px; } .grow { flex:1; min-width:0; } header small { display:block; color:var(--muted); overflow:hidden; text-overflow:ellipsis; }
    .av { width:48px; height:48px; flex:none; display:grid; place-items:center; border-radius:16px; background:linear-gradient(135deg,#6366f1,#a855f7); color:#fff; font:700 .9rem 'Inter'; box-shadow:0 10px 22px rgba(99,102,241,.4); } .pre .ui-chip { padding:6px 11px; font-size:.7rem; }
    ul { list-style:none; margin:0; padding:0; display:grid; gap:6px; } li { display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:14px; background:#f8fafc; transition:background .4s, transform .35s var(--ease); } li:hover { transform:translateX(4px); } li.on { background:#ecfdf5; }
    li > div { flex:1; min-width:0; } li b { display:block; font-size:.85rem; } li small { color:var(--muted); font-size:.72rem; line-height:1.35; } .saved { margin:0; color:#047857; font-size:.8rem; font-weight:600; animation:fadeUp .3s var(--ease); }
    form { display:grid; gap:12px; } .pw { display:flex; gap:8px; } .pw .ui-in { flex:1; }
  `]
})
export class AdminStaffComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private api = environment.apiUrl + '/staff';
  perms = PERMS; presets = PRESETS;
  staff = signal<Staff[]>([]); busy = signal<number | null>(null); saved = signal<number | null>(null); error = signal(''); delId = signal<number | null>(null);
  modal = signal(false); formError = signal(''); newPerms = signal<string[]>(['MANAGE_RESERVATIONS', 'MANAGE_MESSAGES']);
  form = this.fb.group({ prenom: ['', Validators.required], nom: ['', Validators.required], email: ['', [Validators.required, Validators.email]], telephone: [''], password: ['', [Validators.required, Validators.minLength(8)]] });

  ngOnInit() { this.load(); }
  load() { this.http.get<Staff[]>(this.api).subscribe({ next: l => this.staff.set(l), error: e => this.error.set(apiError(e, 'Chargement impossible')) }); }
  ini(s: Staff) { return ((s.prenom[0] ?? '') + (s.nom[0] ?? '')).toUpperCase(); }
  has(s: Staff, k: string) { return s.permissions.includes(k); }
  same(a: string[], b: string[]) { return a.length === b.length && b.every(x => a.includes(x)); }

  toggle(s: Staff, key: string, on: boolean) { this.save(s, on ? [...s.permissions, key] : s.permissions.filter(p => p !== key)); }
  apply(s: Staff, perms: string[]) { this.save(s, perms); }
  private save(s: Staff, perms: string[]) {
    const before = s.permissions;
    this.staff.update(l => l.map(x => x.id === s.id ? { ...x, permissions: perms } : x));       // instant feedback
    this.busy.set(s.id); this.error.set('');
    this.http.put<Staff>(`${this.api}/${s.id}/permissions`, perms).subscribe({
      next: r => { this.busy.set(null); this.staff.update(l => l.map(x => x.id === r.id ? r : x)); this.saved.set(s.id); setTimeout(() => this.saved.set(null), 2600); },
      error: e => { this.busy.set(null); this.staff.update(l => l.map(x => x.id === s.id ? { ...x, permissions: before } : x)); this.error.set(apiError(e, 'Modification impossible')); }
    });
  }

  openNew() { this.form.reset({ prenom: '', nom: '', email: '', telephone: '', password: '' }); this.newPerms.set(['MANAGE_RESERVATIONS', 'MANAGE_MESSAGES']); this.formError.set(''); this.modal.set(true); }
  gen() { const c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; this.form.patchValue({ password: Array.from({ length: 12 }, () => c[Math.floor(Math.random() * c.length)]).join('') }); }
  create() {
    if (this.form.invalid) { this.form.markAllAsTouched(); this.formError.set('Complétez tous les champs (mot de passe : 8 caractères min.)'); return; }
    this.busy.set(-1); this.formError.set('');
    this.http.post<Staff>(this.api, { ...this.form.getRawValue(), permissions: this.newPerms() }).subscribe({
      next: s => { this.busy.set(null); this.modal.set(false); this.staff.update(l => [...l, s]); },
      error: e => { this.busy.set(null); this.formError.set(apiError(e, 'Création impossible')); }
    });
  }
  remove(s: Staff) { this.http.delete(`${environment.apiUrl}/users/${s.id}`).subscribe({ next: () => { this.delId.set(null); this.staff.update(l => l.filter(x => x.id !== s.id)); }, error: e => this.error.set(apiError(e, 'Suppression impossible')) }); }
}