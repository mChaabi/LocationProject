import { Component, ElementRef, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { AppNotification } from '../models/notification';

@Component({
  selector: 'app-notification-bell', standalone: true, imports: [DatePipe],
  template: `
    <div class="wrap">
      <button class="bell" [class.ring]="ring()" (click)="toggle()" aria-label="Notifications">
        🔔 @if (unread() > 0) { @for (u of [unread()]; track u) { <span class="badge">{{ u > 9 ? '9+' : u }}</span> } }
      </button>
      @if (open()) {
        <div class="panel">
          <header><b>Notifications</b>@if (unread() > 0) { <button (click)="readAll()">Tout marquer comme lu</button> }</header>
          <ul>
            @for (n of items(); track n.id; let i = $index) {
              <li [class.new]="!n.readAt" [style.--i]="i" (click)="go(n)">
                <span class="ic">{{ icon(n.type) }}</span>
                <div class="txt">
                  <b>{{ n.title }}</b><small>{{ n.body }}</small>
                  <em>{{ n.createdAt | date:'dd/MM HH:mm' }}
                    @switch (n.emailStatus) {
                      @case ('SENT') { · ✉️ e-mail envoyé }
                      @case ('PENDING') { · ✉️ envoi en cours… }
                      @case ('FAILED') { · <span class="bad">⚠️ e-mail non envoyé : {{ n.emailError }}</span> }
                      @case ('SKIPPED') { · <span class="bad">✉️ non envoyé : {{ n.emailError }}</span> }
                    }
                  </em>
                </div>
              </li>
            } @empty { <li class="none">🎉 Rien de nouveau</li> }
          </ul>
        </div>
      }
    </div>`,
  styles: [`
    .wrap { position:relative; }
    .bell { position:relative; width:42px; height:42px; border:1px solid rgba(255,255,255,.14); border-radius:50%; background:rgba(255,255,255,.06); cursor:pointer; font-size:1.1rem; transition:background .3s; }
    .bell:hover { background:rgba(255,255,255,.14); } .bell.ring { animation:ring 1s ease-in-out 2; }
    @keyframes ring { 0%, 100% { transform:rotate(0); } 15% { transform:rotate(18deg); } 30% { transform:rotate(-16deg); } 45% { transform:rotate(12deg); } 60% { transform:rotate(-8deg); } }
    .badge { position:absolute; top:-4px; right:-4px; min-width:20px; height:20px; padding:0 5px; display:grid; place-items:center; border-radius:99px; background:#ef4444; color:#fff; font:700 .68rem 'Inter'; animation:pop .5s var(--ease); }
    @keyframes pop { 0% { transform:scale(.3); } 60% { transform:scale(1.3); } }
    .panel { position:absolute; right:-60px; top:calc(100% + 12px); width:min(400px,92vw); max-height:70vh; overflow:auto; border-radius:18px; background:#fff; color:var(--ink); box-shadow:0 26px 60px rgba(15,23,42,.35); transform-origin:top right; animation:menuIn .28s var(--ease) both; }
    @keyframes menuIn { from { opacity:0; transform:scale(.92) translateY(-8px); } }
    header { position:sticky; top:0; display:flex; justify-content:space-between; align-items:center; padding:14px 16px; background:#fff; border-bottom:1px solid var(--line); }
    header button { border:0; background:none; color:var(--primary); font:600 .78rem 'Inter'; cursor:pointer; }
    ul { list-style:none; margin:0; padding:6px; }
    li { display:flex; gap:12px; padding:12px; border-radius:12px; cursor:pointer; animation:fadeUp .4s var(--ease) backwards; animation-delay:calc(var(--i) * 40ms); transition:background .25s; }
    li:hover { background:#eef2ff; } li.new { background:#f5f3ff; } li.none { justify-content:center; color:var(--muted); cursor:default; }
    .ic { width:38px; height:38px; flex:none; display:grid; place-items:center; border-radius:12px; background:#eef2ff; font-size:1.1rem; }
    .txt { min-width:0; display:grid; gap:2px; } .txt small { color:#475569; } .txt em { font-style:normal; color:var(--muted); font-size:.72rem; } .bad { color:#b91c1c; }
  `]
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private router = inject(Router);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private api = 'http://localhost:8080/api/notifications';
  private timer?: ReturnType<typeof setInterval>;

  items = signal<AppNotification[]>([]);
  unread = signal(0);
  open = signal(false);
  ring = signal(false);

  ngOnInit() { this.load(); this.timer = setInterval(() => this.load(), 30000); }
  ngOnDestroy() { clearInterval(this.timer); }

  load() {
    this.http.get<{ items: AppNotification[]; unread: number }>(this.api).subscribe({
      next: f => {
        if (f.unread > this.unread()) { this.ring.set(true); setTimeout(() => this.ring.set(false), 2200); }
        this.items.set(f.items); this.unread.set(f.unread);
      },
      error: () => { /* the bell stays quiet when the server is down */ }
    });
  }
  toggle() { this.open.update(o => !o); if (this.open()) this.load(); }
  readAll() { this.http.post(`${this.api}/read-all`, null).subscribe(() => this.load()); }
  go(n: AppNotification) { this.open.set(false); this.router.navigateByUrl(n.link); }
  icon(t: string) { return t === 'RESERVATION' ? '📅' : t === 'DOCUMENT' ? '🪪' : t === 'STATE' ? '📹' : '🔔'; }

  @HostListener('document:click', ['$event']) outside(e: Event) { if (!this.host.nativeElement.contains(e.target as Node)) this.open.set(false); }
}