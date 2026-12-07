import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  from,
  map,
  shareReplay,
  switchMap,
  tap,
  throwError,
  timeout,
} from 'rxjs';
import { environment } from '../../environments/environment';
import { User } from '../models/user';
import { TokenStore } from './token-store';
import { ToastService } from './toast-service';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private store = inject(TokenStore);
  private router = inject(Router);
  private toast = inject(ToastService);
  private api = environment.apiUrl;

  accessToken: string | null = null; // memory only, never stored
  currentUser = signal<User | null>(null);
  isAdmin = computed(() => this.currentUser()?.role?.toLowerCase() === 'admin');
  private refreshing$?: Observable<string>;

  async restore(): Promise<void> {
    if (!(await this.store.get())) return;
    try {
      await firstValueFrom(this.refresh().pipe(timeout(4000)));
    } catch {
      /* offline: stay logged out, the app still opens */
    }
  }

  login(email: string, password: string) {
    return this.http
      .post<AuthResponse>(`${this.api}/auth/login`, { email, password })
      .pipe(tap((r) => this.apply(r)));
  }
  register(data: object) {
    return this.http.post<User>(`${this.api}/users/register`, data);
  }
  updateUser(u: User) {
    this.currentUser.set(u);
  }

  /** Shared: ten requests failing together trigger a single refresh */
  refresh(): Observable<string> {
    if (!this.refreshing$) {
      this.refreshing$ = from(this.store.get()).pipe(
        switchMap((rt) =>
          rt
            ? this.http.post<AuthResponse>(`${this.api}/auth/refresh`, { refreshToken: rt })
            : throwError(() => new Error('no session'))
        ),
        tap((r) => this.apply(r)),
        map((r) => r.accessToken),
        catchError((e) => {
          if (e?.status === 401) void this.clear();
          return throwError(() => e);
        }),
        finalize(() => (this.refreshing$ = undefined)),
        shareReplay(1)
      );
    }
    return this.refreshing$;
  }

  async logout() {
    const rt = await this.store.get();
    await this.clear();
    if (rt)
      this.http.post(`${this.api}/auth/logout`, { refreshToken: rt }).subscribe({
        error: () => {
          /* nothing to do */
        },
      });
  }

  /** The session could not be renewed */
  expire() {
    if (!this.currentUser()) return;
    void this.clear();
    this.toast.show('Votre session a expiré. Veuillez vous reconnecter.', 'warn', 'expired');
    this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
  }

  private apply(r: AuthResponse) {
    this.accessToken = r.accessToken;
    this.currentUser.set(r.user);
    void this.store.set(r.refreshToken);
  }
  private async clear() {
    this.accessToken = null;
    this.currentUser.set(null);
    await this.store.clear();
  }
}
