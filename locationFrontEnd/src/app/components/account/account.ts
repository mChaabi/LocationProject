import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { UserService } from '../../services/user-service';
import { apiError } from '../../shared/api-error';
import { User } from '../../models/user';

@Component({
  selector: 'app-account', standalone: true, imports: [RouterLink],
  template: `
    <section class="page">
      <header class="head"><h1>Mon <em>compte</em></h1><p>Vos informations et votre confidentialité.</p></header>

      @if (auth.currentUser(); as u) {
        <div class="card me">
          <span class="avatar big">{{ initials(u) }}</span>
          <div class="grow"><b>{{ u.prenom }} {{ u.nom }}</b><small>{{ u.email }}</small><small>📞 {{ u.telephone }}</small></div>
        </div>

        <div class="links">
          <a routerLink="/mes-reservations" class="card link"><span>📅</span><b>Mes réservations</b><i>›</i></a>
          <a routerLink="/mes-documents" class="card link"><span>🪪</span><b>Mes documents</b><i>›</i></a>
          <button type="button" class="card link" (click)="logout()"><span>↩️</span><b>Se déconnecter</b><i>›</i></button>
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
    .page { max-width:620px; margin:0 auto; padding:56px 20px 90px; } .head { text-align:center; margin-bottom:30px; animation:fadeUp .6s var(--ease) backwards; } .head p { color:var(--muted); }
    .card { display:flex; align-items:center; gap:14px; padding:18px; background:var(--card); border:1px solid var(--line); border-radius:18px; box-shadow:var(--shadow); animation:fadeUp .5s var(--ease) backwards; }
    .me { margin-bottom:14px; } .me small { display:block; color:var(--muted); } .grow { flex:1; } .avatar.big { width:56px; height:56px; font-size:1.1rem; }
    .links { display:grid; gap:10px; margin-bottom:26px; }
    .link { width:100%; cursor:pointer; text-align:left; font:600 1rem 'Inter'; color:var(--ink); transition:transform .3s var(--ease), box-shadow .3s; } .link:hover { transform:translateX(6px); box-shadow:0 16px 34px rgba(79,70,229,.14); }
    .link b { flex:1; } .link i { color:var(--muted); font-style:normal; font-size:1.4rem; }
    .danger { border:1px solid #fecaca; border-radius:18px; background:#fff7f7; overflow:hidden; animation:fadeUp .5s var(--ease) .15s backwards; }
    .danger.shake { animation:shake .45s var(--ease); } @keyframes shake { 20%, 60% { transform:translateX(-8px); } 40%, 80% { transform:translateX(8px); } }
    .toggle { width:100%; display:flex; justify-content:space-between; align-items:center; padding:18px; border:0; background:none; cursor:pointer; color:#b91c1c; font:700 .95rem 'Inter'; } .toggle i { font-style:normal; font-size:1.3rem; }
    .collapse { display:grid; grid-template-rows:0fr; transition:grid-template-rows .5s var(--ease); } .danger.open .collapse { grid-template-rows:1fr; }
    .inner { overflow:hidden; padding:0 18px; } .danger.open .inner { padding-bottom:18px; }
    .inner ul { padding-left:18px; color:#475569; font-size:.9rem; line-height:1.7; }
    label { display:grid; gap:6px; margin-top:12px; font:600 .8rem 'Inter'; color:var(--muted); } input { padding:13px; border:2px solid var(--line); border-radius:12px; font:inherit; } input:focus { border-color:#ef4444; outline:0; }
    .err { color:var(--danger); font-size:.88rem; } .del { width:100%; margin-top:16px; padding:14px; border:0; border-radius:12px; cursor:pointer; background:#ef4444; color:#fff; font:700 .95rem 'Inter'; transition:transform .25s var(--ease), opacity .25s; } .del:disabled { opacity:.4; cursor:not-allowed; } .del:hover:not(:disabled) { transform:translateY(-2px); }
    .bye { position:fixed; inset:0; z-index:4000; display:grid; place-content:center; justify-items:center; gap:6px; text-align:center; background:rgba(11,18,32,.96); color:#fff; animation:fadeIn .4s both; }
    .check { width:92px; height:92px; border-radius:50%; background:linear-gradient(135deg,#10b981,#059669); animation:pop .6s var(--ease); } .check svg { width:100%; height:100%; }
    .check path { fill:none; stroke:#fff; stroke-width:4; stroke-linecap:round; stroke-linejoin:round; stroke-dasharray:50; stroke-dashoffset:50; animation:draw .6s var(--ease) .4s forwards; }
    @keyframes draw { to { stroke-dashoffset:0; } } @keyframes pop { 0% { transform:scale(.3); } 60% { transform:scale(1.12); } }
  `]
})
export class AccountComponent {
  readonly auth = inject(AuthService);
  private users = inject(UserService);
  private router = inject(Router);

  open = signal(false);
  word = signal('');
  password = signal('');
  busy = signal(false);
  error = signal('');
  shake = signal(false);
  done = signal(false);
  canDelete = computed(() => this.word().trim().toUpperCase() === 'SUPPRIMER' && this.password().length > 0 && !this.busy());

  initials(u: User) { return ((u.prenom?.[0] ?? '') + (u.nom?.[0] ?? '')).toUpperCase(); }
  async logout() { await this.auth.logout(); this.router.navigate(['/home']); }

  remove() {
    this.busy.set(true); this.error.set('');
    this.users.deleteMe(this.password()).subscribe({
      next: () => {
        this.done.set(true);
        setTimeout(async () => { await this.auth.logout(); this.router.navigate(['/home']); }, 2600);
      },
      error: e => { this.busy.set(false); this.error.set(apiError(e, 'Suppression impossible')); this.shake.set(true); setTimeout(() => this.shake.set(false), 500); }
    });
  }
}