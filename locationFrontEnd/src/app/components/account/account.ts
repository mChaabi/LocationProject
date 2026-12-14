import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { User } from '../../models/user';
import { AuthService } from '../../services/auth-service';
import { ReservationService } from '../../services/reservation-service';
import { UserService } from '../../services/user-service';
import { apiError } from '../../shared/api-error';
import { PageHeroComponent } from '../../shared/page-hero';

@Component({
  selector: 'app-account', standalone: true, imports: [RouterLink, ReactiveFormsModule, PageHeroComponent],
  template: `
    <section class="page">
      @if (auth.currentUser(); as u) {
        <app-page-hero eyebrow="MON ESPACE" title="Mon" accent="compte" [subtitle]="'Bonjour ' + u.prenom + ', gérez vos informations et votre sécurité.'" tone="indigo">
          <div class="me">
            <span class="ava">{{ initials(u) }}</span>
            <div><b>{{ u.prenom }} {{ u.nom }}</b><small>{{ u.email }} · {{ u.telephone }}</small>@if (since()) { <small>Membre depuis {{ since() }}</small> }</div>
            @if (loyalty(); as l) { <span class="tier">🏅 {{ l.tier }} · −{{ l.rate }}%</span> }
          </div>
        </app-page-hero>

        <div class="stats">
          <article class="stat"><b>{{ stats().total }}</b><small>Réservations</small></article>
          <article class="stat"><b>{{ stats().ok }}</b><small>Confirmées</small></article>
          <article class="stat"><b>{{ stats().saved }}€</b><small>Économisés</small></article>
        </div>

        <div class="links">
          <a routerLink="/mes-reservations" class="card link"><span>📅</span><b>Mes réservations</b><i>›</i></a>
          <a routerLink="/mes-documents" class="card link"><span>🪪</span><b>Mes documents</b><i>›</i></a>
          <button type="button" class="card link" (click)="logout()"><span>↩️</span><b>Se déconnecter</b><i>›</i></button>
        </div>

        <div class="cols">
          <section class="card box">
            <header><h2>Informations personnelles</h2>@if (!editing()) { <button type="button" class="mini" (click)="startEdit(u)">✏️ Modifier</button> }</header>
            @if (!editing()) {
              <dl><div><dt>Prénom</dt><dd>{{ u.prenom }}</dd></div><div><dt>Nom</dt><dd>{{ u.nom }}</dd></div><div><dt>E-mail</dt><dd>{{ u.email }}</dd></div><div><dt>Téléphone</dt><dd>{{ u.telephone }}</dd></div></dl>
              @if (idMsg()) { <p class="ok">{{ idMsg() }}</p> }
            } @else {
              <form [formGroup]="idForm" (ngSubmit)="saveIdentity()">
                <div class="two"><label>Prénom<input formControlName="prenom"></label><label>Nom<input formControlName="nom"></label></div>
                <label>Téléphone<input formControlName="telephone" type="tel" placeholder="0600000000"></label>
                @if (idForm.controls.telephone.touched && idForm.controls.telephone.invalid) { <p class="err">Téléphone invalide (8 à 16 chiffres).</p> }
                @if (idErr()) { <p class="err">{{ idErr() }}</p> }
                <div class="row"><button type="submit" class="btn" [disabled]="idForm.invalid || idBusy()">{{ idBusy() ? 'Enregistrement…' : 'Enregistrer' }}</button><button type="button" class="ghost" (click)="editing.set(false)">Annuler</button></div>
              </form>
            }
          </section>

          <section class="card box">
            <header><h2>Sécurité</h2></header>
            <form [formGroup]="pwForm" (ngSubmit)="changePassword()">
              <label>Mot de passe actuel<input type="password" formControlName="current" autocomplete="current-password"></label>
              <label>Nouveau mot de passe<input type="password" formControlName="next" autocomplete="new-password" placeholder="8 caractères minimum"></label>
              <label>Confirmer<input type="password" formControlName="again" autocomplete="new-password"></label>
              @if (pwErr()) { <p class="err">{{ pwErr() }}</p> }
              @if (pwMsg()) { <p class="ok">{{ pwMsg() }}</p> }
              <button type="submit" class="btn" [disabled]="pwForm.invalid || pwBusy()">{{ pwBusy() ? 'Modification…' : 'Changer le mot de passe' }}</button>
              <small class="hint">Pour votre sécurité, vous serez déconnecté de tous vos appareils.</small>
            </form>
          </section>
        </div>

        <section class="danger" [class.open]="open()" [class.shake]="shake()">
          <button type="button" class="toggle" (click)="open.set(!open())"><span>⚠️ Supprimer mon compte</span><i>{{ open() ? '−' : '+' }}</i></button>
          <div class="collapse"><div class="inner">
            <p>Cette action est <b>définitive</b>.</p>
            <ul>
              <li>🗑️ Vos documents (permis, pièce d’identité) sont effacés.</li>
              <li>🔒 Votre accès est fermé sur tous vos appareils.</li>
              <li>📄 Les réservations et contrats signés sont conservés par l’agence (obligations comptables et légales).</li>
            </ul>
            <label>Tapez <b>SUPPRIMER</b> pour confirmer<input [value]="word()" (input)="word.set($any($event.target).value)" placeholder="SUPPRIMER"></label>
            <label>Votre mot de passe<input type="password" [value]="password()" (input)="password.set($any($event.target).value)" autocomplete="current-password"></label>
            @if (error()) { <p class="err">{{ error() }}</p> }
            <button type="button" class="del" [disabled]="!canDelete()" (click)="remove()">{{ busy() ? 'Suppression…' : 'Supprimer définitivement mon compte' }}</button>
          </div></div>
        </section>
      }
    </section>

    @if (done()) {
      <div class="bye"><div class="check"><svg viewBox="0 0 52 52"><path d="M14 27l8 8 16-17"/></svg></div><h2>Compte supprimé</h2><p>Merci d’avoir utilisé AutoDrive. À bientôt.</p></div>
    }`,
  styles: [`
    .page { max-width:900px; margin:0 auto; padding:34px 22px 90px; }
    .me { display:flex; align-items:center; flex-wrap:wrap; gap:14px; padding:14px 18px; border-radius:20px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.16); } .me small { display:block; color:#c7d2fe; }
    .ava { width:56px; height:56px; display:grid; place-items:center; border-radius:50%; background:linear-gradient(135deg,#6366f1,#a855f7); font:700 1.1rem 'Inter'; border:3px solid rgba(255,255,255,.4); }
    .tier { margin-left:auto; padding:7px 14px; border-radius:99px; background:#fef3c7; color:#92400e; font:700 .78rem 'Inter'; }
    .stats { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; margin-bottom:16px; } .stat { padding:18px; text-align:center; background:var(--card); border:1px solid var(--line); border-radius:20px; box-shadow:var(--shadow); } .stat b { display:block; font-size:1.8rem; color:var(--primary); } .stat small { color:var(--muted); font-weight:600; }
    .card { display:flex; align-items:center; gap:14px; background:var(--card); border:1px solid var(--line); border-radius:20px; box-shadow:var(--shadow); }
    .links { display:grid; gap:10px; margin-bottom:22px; } .link { width:100%; padding:18px; cursor:pointer; text-align:left; font:600 1rem 'Inter'; color:var(--ink); text-decoration:none; transition:transform .3s var(--ease), box-shadow .3s; } .link:hover { transform:translateX(6px); box-shadow:0 16px 34px rgba(79,70,229,.14); } .link b { flex:1; } .link i { color:var(--muted); font-style:normal; font-size:1.4rem; }
    .cols { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:22px; align-items:start; } .box { display:block; padding:22px; } .box header { display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; } h2 { margin:0; font-size:1.1rem; }
    dl { display:grid; gap:10px; margin:0; } dl div { display:flex; justify-content:space-between; gap:12px; padding:10px 14px; border-radius:12px; background:#f8fafc; } dt { color:var(--muted); font-size:.85rem; } dd { margin:0; font-weight:600; text-align:right; word-break:break-all; }
    form { display:grid; gap:12px; } .two { display:grid; grid-template-columns:1fr 1fr; gap:12px; } label { display:grid; gap:6px; font:600 .8rem 'Inter'; color:var(--muted); }
    input { padding:13px; border:2px solid var(--line); border-radius:12px; font:inherit; color:var(--ink); } input:focus { border-color:var(--primary); outline:0; box-shadow:0 0 0 4px rgba(79,70,229,.1); }
    .row { display:flex; gap:10px; } .btn { padding:13px 18px; border:0; border-radius:12px; cursor:pointer; color:#fff; font:700 .9rem 'Inter'; background:linear-gradient(135deg,#4f46e5,#7c3aed); } .btn:disabled { opacity:.5; cursor:not-allowed; }
    .ghost, .mini { padding:10px 14px; border:1.5px solid var(--line); border-radius:12px; background:#fff; cursor:pointer; font:600 .82rem 'Inter'; } .hint { color:var(--muted); font-size:.78rem; }
    .ok { margin:0; color:#047857; font-weight:600; font-size:.88rem; } .err { margin:0; color:var(--danger); font-size:.88rem; }
    .danger { border:1px solid #fecaca; border-radius:18px; background:#fff7f7; overflow:hidden; } .danger.shake { animation:shake .45s var(--ease); } @keyframes shake { 20%, 60% { transform:translateX(-8px); } 40%, 80% { transform:translateX(8px); } }
    .toggle { width:100%; display:flex; justify-content:space-between; align-items:center; padding:18px; border:0; background:none; cursor:pointer; color:#b91c1c; font:700 .95rem 'Inter'; } .toggle i { font-style:normal; font-size:1.3rem; }
    .collapse { display:grid; grid-template-rows:0fr; transition:grid-template-rows .5s var(--ease); } .danger.open .collapse { grid-template-rows:1fr; } .inner { overflow:hidden; padding:0 18px; } .danger.open .inner { padding-bottom:18px; } .inner ul { padding-left:18px; color:#475569; font-size:.9rem; line-height:1.7; }
    .danger input:focus { border-color:#ef4444; box-shadow:none; } .del { width:100%; margin-top:16px; padding:14px; border:0; border-radius:12px; cursor:pointer; background:#ef4444; color:#fff; font:700 .95rem 'Inter'; transition:transform .25s var(--ease), opacity .25s; } .del:disabled { opacity:.4; cursor:not-allowed; } .del:hover:not(:disabled) { transform:translateY(-2px); }
    .bye { position:fixed; inset:0; z-index:4000; display:grid; place-content:center; justify-items:center; gap:6px; text-align:center; background:rgba(11,18,32,.96); color:#fff; animation:fadeIn .4s both; }
    .check { width:92px; height:92px; border-radius:50%; background:linear-gradient(135deg,#10b981,#059669); animation:pop .6s var(--ease); } .check svg { width:100%; height:100%; } .check path { fill:none; stroke:#fff; stroke-width:4; stroke-linecap:round; stroke-linejoin:round; stroke-dasharray:50; stroke-dashoffset:50; animation:draw .6s var(--ease) .4s forwards; }
    @keyframes draw { to { stroke-dashoffset:0; } } @keyframes pop { 0% { transform:scale(.3); } 60% { transform:scale(1.12); } }
    @media (max-width:760px) { .cols { grid-template-columns:1fr; } .two { grid-template-columns:1fr; } .tier { margin-left:0; } }
  `]
})
export class AccountComponent implements OnInit {
  readonly auth = inject(AuthService);
  private users = inject(UserService);
  private res = inject(ReservationService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private api = environment.apiUrl + '/users/me';

  list = signal<any[] | null>(null); loyalty = signal<any | null>(null);
  stats = computed(() => {
    const l = this.list() ?? [];
    return { total: l.length, ok: l.filter(r => r.statut === 'confirmee').length, saved: Math.round(l.filter(r => r.statut !== 'annulee').reduce((s, r) => s + (r.remise ?? 0), 0)) };
  });
  since = computed(() => { const d = this.auth.currentUser()?.dateInscription; return d ? new Date(d).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : ''; });

  editing = signal(false); idBusy = signal(false); idMsg = signal(''); idErr = signal('');
  idForm = this.fb.nonNullable.group({ prenom: ['', Validators.required], nom: ['', Validators.required], telephone: ['', [Validators.required, Validators.pattern(/^\+?[0-9 ]{8,16}$/)]] });
  pwBusy = signal(false); pwMsg = signal(''); pwErr = signal('');
  pwForm = this.fb.nonNullable.group({ current: ['', Validators.required], next: ['', [Validators.required, Validators.minLength(8)]], again: ['', Validators.required] });

  open = signal(false); word = signal(''); password = signal(''); busy = signal(false); error = signal(''); shake = signal(false); done = signal(false);
  canDelete = computed(() => this.word().trim().toUpperCase() === 'SUPPRIMER' && this.password().length > 0 && !this.busy());

  ngOnInit() {
    const u = this.auth.currentUser(); if (!u) return;
    const uid = String(u.id);
    this.res.getUserReservations(uid).subscribe({ next: l => this.list.set(l), error: () => this.list.set([]) });
    this.res.loyalty(uid).subscribe({ next: l => this.loyalty.set(l), error: () => {} });
  }
  initials(u: User) { return ((u.prenom?.[0] ?? '') + (u.nom?.[0] ?? '')).toUpperCase(); }
  async logout() { await this.auth.logout(); this.router.navigate(['/home']); }

  startEdit(u: User) { this.idMsg.set(''); this.idErr.set(''); this.idForm.reset({ prenom: u.prenom, nom: u.nom, telephone: u.telephone }); this.editing.set(true); }
  saveIdentity() {
    if (this.idForm.invalid) return;
    this.idBusy.set(true); this.idErr.set('');
    this.http.put<any>(`${this.api}/identity`, this.idForm.getRawValue()).subscribe({
      next: r => { this.idBusy.set(false); this.editing.set(false); this.idMsg.set('✓ Informations mises à jour'); this.auth.currentUser.update(u => u ? { ...u, prenom: r.prenom, nom: r.nom, telephone: r.telephone } : u); },
      error: e => { this.idBusy.set(false); this.idErr.set(apiError(e, 'Mise à jour impossible')); }
    });
  }
  changePassword() {
    const v = this.pwForm.getRawValue();
    if (v.next !== v.again) { this.pwErr.set('Les deux mots de passe ne correspondent pas.'); return; }
    this.pwBusy.set(true); this.pwErr.set(''); this.pwMsg.set('');
    this.http.post<void>(`${this.api}/password`, { current: v.current, next: v.next }).subscribe({
      next: () => { this.pwBusy.set(false); this.pwMsg.set('✓ Mot de passe modifié. Reconnexion…'); setTimeout(async () => { await this.auth.logout(); this.router.navigate(['/login']); }, 1600); },
      error: e => { this.pwBusy.set(false); this.pwErr.set(apiError(e, 'Modification impossible')); }
    });
  }

  remove() {
    this.busy.set(true); this.error.set('');
    this.users.deleteMe(this.password()).subscribe({
      next: () => { this.done.set(true); setTimeout(async () => { await this.auth.logout(); this.router.navigate(['/home']); }, 2600); },
      error: e => { this.busy.set(false); this.error.set(apiError(e, 'Suppression impossible')); this.shake.set(true); setTimeout(() => this.shake.set(false), 500); }
    });
  }
}