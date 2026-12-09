import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth-service';
import { can } from '../../shared/perm';

@Injectable({ providedIn: 'root' })
export class AdminBadges {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private api = environment.apiUrl;
  pending = signal(0); messages = signal(0); unpaid = signal(0); docs = signal(0); maint = signal(0);
  alerts = computed(() => this.docs() + this.maint());
  private started = false;

  start() { if (this.started) return; this.started = true; this.refresh(); setInterval(() => this.refresh(), 60000); }
  refresh() {
    const u = this.auth.currentUser(), h = this.http, a = this.api, ig = { error: () => {} };
    if (can(u, 'MANAGE_RESERVATIONS')) h.get<any[]>(`${a}/reservations`).subscribe({ next: l => this.pending.set(l.filter(r => r.statut === 'en_attente').length), ...ig });
    if (can(u, 'MANAGE_MESSAGES')) h.get<{ count: number }>(`${a}/contacts/unread-count`).subscribe({ next: r => this.messages.set(r.count), ...ig });
    if (can(u, 'MANAGE_PAYMENTS')) h.get<any[]>(`${a}/payments/unpaid?filter=LATE`).subscribe({ next: l => this.unpaid.set(l.length), ...ig });
    if (can(u, 'MANAGE_CARS')) h.get<any[]>(`${a}/car-papers/alerts`).subscribe({ next: l => this.docs.set(l.length), ...ig });
    if (can(u, 'MANAGE_MAINTENANCE')) h.get<any[]>(`${a}/expenses/due`).subscribe({ next: l => this.maint.set(l.length), ...ig });
  }
}