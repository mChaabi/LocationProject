import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../services/auth-service';

@Component({
  selector: 'app-bottom-nav', standalone: true, imports: [RouterLink, RouterLinkActive],
  template: `
    @if (show()) {
      <nav class="tabs">
        @for (t of tabs(); track t.path) {
          <a [routerLink]="t.path" routerLinkActive="on"><span>{{ t.icon }}</span><small>{{ t.label }}</small></a>
        }
      </nav>
    }`,
  styles: [`
    .tabs { display:none; }
    @media (max-width:900px) {
      .tabs { position:fixed; left:0; right:0; bottom:0; z-index:900; display:grid; grid-template-columns:repeat(4,1fr);
        padding:6px 8px calc(6px + env(safe-area-inset-bottom, 0px)); background:rgba(11,18,32,.94); backdrop-filter:blur(16px);
        border-top:1px solid rgba(255,255,255,.08); animation:up .5s var(--ease) both; }
      a { position:relative; display:grid; justify-items:center; gap:2px; padding:8px 0; border-radius:14px; color:#94a3b8; transition:color .3s, background .3s; }
      a span { font-size:1.25rem; transition:transform .4s var(--ease); } a small { font:600 .66rem 'Inter'; }
      a:active { background:rgba(255,255,255,.08); }
      a.on { color:#fff; } a.on span { transform:translateY(-3px) scale(1.18); }
      a.on::before { content:''; position:absolute; top:-6px; width:28px; height:3px; border-radius:3px; background:linear-gradient(90deg,#818cf8,#c084fc); animation:grow .4s var(--ease); }
      @keyframes up { from { transform:translateY(100%); } } @keyframes grow { from { transform:scaleX(0); } }
    }
  `]
})
export class BottomNavComponent {
  private router = inject(Router);
  private auth = inject(AuthService);
  private url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });

  show = computed(() => !['/reservation', '/admin', '/etat-du-vehicule'].some(p => this.url().startsWith(p)));
  tabs = computed(() => [
    { path: '/home', icon: '🏠', label: 'Accueil' },
    { path: '/cars', icon: '🚗', label: 'Voitures' },
    { path: '/mes-reservations', icon: '📅', label: 'Réservations' },
    this.auth.currentUser() ? { path: '/mon-compte', icon: '👤', label: 'Compte' } : { path: '/login', icon: '👤', label: 'Connexion' }
  ]);
}