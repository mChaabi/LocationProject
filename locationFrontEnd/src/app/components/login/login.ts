import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { apiError } from '../../shared/api-error';

@Component({
  selector: 'app-login', standalone: true, imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="wrap">
      <form class="box" [class.shake]="shake()" [formGroup]="form" (ngSubmit)="submit()">
        <h1>Connexion <em>AutoDrive</em></h1>
        <input type="email" formControlName="email" placeholder="Email" autocomplete="username">
        <input type="password" formControlName="password" placeholder="Mot de passe" autocomplete="current-password">
        @if (error()) { <p class="err">{{ error() }}</p> }
        <button class="btn" [disabled]="form.invalid || busy()">{{ busy() ? 'Connexion…' : 'Se connecter' }}</button>
        <p class="alt">Pas de compte ? <a routerLink="/register">Inscription</a></p>
      </form>
    </div>`,
  styles: [`
    .wrap { min-height:70vh; display:grid; place-items:center; padding:24px; }
    .box { width:100%; max-width:420px; padding:40px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow); animation:fadeUp .7s var(--ease) both; }
    .box.shake { animation:shake .45s var(--ease); } @keyframes shake { 20%, 60% { transform:translateX(-9px); } 40%, 80% { transform:translateX(9px); } }
    h1 { font-size:1.7rem; margin-bottom:24px; }
    input { width:100%; padding:14px; margin-bottom:14px; border:2px solid var(--line); border-radius:12px; font:inherit; transition:border .3s; } input:focus { border-color:var(--primary); outline:0; }
    .btn { width:100%; } .err { color:var(--danger); font-size:.88rem; } .alt { text-align:center; color:var(--muted); font-size:.9rem; } .alt a { color:var(--primary); font-weight:600; }
  `]
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  busy = signal(false);
  shake = signal(false);
  error = signal('');
  form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });

  submit() {
    const { email, password } = this.form.getRawValue();
    this.busy.set(true); this.error.set('');
    this.auth.login(email, password).subscribe({
      next: r => {
        const ret = this.route.snapshot.queryParamMap.get('returnUrl');
        const safe = ret && ret.startsWith('/') && !ret.startsWith('//') ? ret : (r.user.role?.toLowerCase() === 'admin' ? '/admin' : '/home');
        this.router.navigateByUrl(safe);
      },
      error: e => {
        this.busy.set(false); this.error.set(apiError(e, 'Connexion impossible'));
        this.shake.set(true); setTimeout(() => this.shake.set(false), 500);
      }
    });
  }
}