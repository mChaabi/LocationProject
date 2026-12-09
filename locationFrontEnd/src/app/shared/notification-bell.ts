import { Component, ElementRef, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { AgencyService } from '../services/agency-service';
import { ContractService } from '../services/contract-service';
import { saveBlob } from './download';
import { ago } from './format';
import { whatsappLink } from './whatsapp';

export interface AppNotification {
  id: number; type: string; title: string; body: string; link: string; createdAt: string; readAt: string | null;
  emailStatus: 'NONE' | 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED'; emailError: string | null;
}
interface Group { label: string; items: AppNotification[]; }

@Component({
  selector: 'app-notification-bell', standalone: true,
  template: `
    <div class="bell">
      <button type="button" class="bb" [class.ring]="ring()" (click)="toggle()" aria-label="Notifications">🔔
        @if (unread()) { <i class="badge">{{ unread() > 99 ? '99+' : unread() }}</i> }
      </button>

      @if (open()) {
        <section class="panel">
          <header>
            <div><h3>Notifications</h3><small>{{ unread() ? unread() + ' non lue(s)' : 'Tout est lu ✓' }}</small></div>
            <button type="button" class="link" [disabled]="!unread()" (click)="readAll()">Tout marquer comme lu</button>
          </header>

          <div class="tabs" [style.--idx]="catIdx()">
            <i></i>
            @for (c of cats; track c.key) {
              <button type="button" [class.on]="cat() === c.key" (click)="cat.set(c.key)">{{ c.label }}@if (count(c.key); as n) { <em>{{ n }}</em> }</button>
            }
          </div>

          <div class="list">
            @for (g of groups(); track g.label) {
              <p class="day">{{ g.label }}</p>
              @for (n of g.items; track n.id; let i = $index) {
                <article class="n" [class.unread]="!n.readAt" [class.open]="expanded() === n.id" [attr.data-t]="n.type" [style.--i]="i">
                  <button type="button" class="row" (click)="toggleItem(n)">
                    <span class="ico">{{ icon(n.type) }}</span>
                    <span class="tx"><b>{{ n.title }}</b><small>{{ n.body }}</small></span>
                    <span class="meta"><time>{{ ago(n.createdAt) }}</time>@if (!n.readAt) { <i class="dot"></i> }</span>
                  </button>

                  @if (expanded() === n.id) {
                    <div class="more">
                      @if (n.type === 'MESSAGE') {
                        @if (msg(); as m) {
                          <blockquote>{{ m.message }}</blockquote>
                          <div class="acts">
                            <a class="act" [href]="mailHref(m)">✉️ Répondre par e-mail</a>
                            @if (waHref(m); as w) { <a class="act wa" [href]="w" target="_blank" rel="noopener">💬 WhatsApp</a> }
                            @if (m.id) { <button type="button" class="act" (click)="markReplied(m)">{{ replied() ? '✓ Répondu' : 'Marquer répondu' }}</button> }
                          </div>
                        } @else { <div class="skeleton" style="height:64px"></div> }
                      } @else {
                        <div class="acts">
                          <button type="button" class="act main" (click)="openLink(n)">📁 {{ resId(n) ? 'Ouvrir le dossier' : 'Voir' }}</button>
                          @if (n.type === 'RESERVATION' && resId(n); as rid) { <button type="button" class="act" (click)="contract(rid)">📄 Contrat PDF</button> }
                        </div>
                      }
                      @if (n.emailStatus === 'FAILED') { <p class="warn">✉️ L’e-mail de cette notification n’a pas été envoyé</p> }
                    </div>
                  }
                </article>
              }
            } @empty { <div class="empty">🔕 Rien ici pour le moment.</div> }
          </div>
        </section>
      }
    </div>`,
  styles: [`
    .bell { position:relative; } .bb { position:relative; width:42px; height:42px; display:grid; place-items:center; border:1px solid rgba(255,255,255,.14); border-radius:50%; background:rgba(255,255,255,.06); cursor:pointer; font-size:1.1rem; transition:background .3s, transform .3s var(--ease); }
    .bb:hover { background:rgba(255,255,255,.16); transform:scale(1.08); } .bb.ring { animation:shake 1s var(--ease) 2; }
    .badge { position:absolute; top:-5px; right:-5px; min-width:20px; padding:2px 5px; border-radius:99px; background:#ef4444; color:#fff; font:700 .65rem 'Inter'; font-style:normal; animation:pop .5s var(--ease); }
    .panel { position:absolute; right:0; top:calc(100% + 14px); z-index:3000; width:min(450px, 94vw); max-height:min(72vh, 660px); display:flex; flex-direction:column; overflow:hidden; background:#fff; color:var(--ink);
      border:1px solid var(--line); border-radius:22px; box-shadow:0 40px 90px rgba(15,23,42,.35); transform-origin:top right; animation:panelIn .45s var(--ease-cine); }
    header { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:18px 20px 10px; } h3 { margin:0; } header small { color:var(--muted); }
    .link { border:0; background:none; cursor:pointer; color:var(--primary); font:600 .8rem 'Inter'; } .link:disabled { opacity:.4; cursor:default; }
    .tabs { position:relative; display:grid; grid-template-columns:repeat(5,1fr); margin:0 16px 10px; padding:4px; border-radius:99px; background:#f1f5f9; }
    .tabs i { position:absolute; top:4px; bottom:4px; left:4px; width:calc((100% - 8px) / 5); border-radius:99px; background:#fff; box-shadow:var(--shadow); transform:translateX(calc(var(--idx, 0) * 100%)); transition:transform .45s var(--ease); }
    .tabs button { position:relative; padding:8px 2px; border:0; background:none; cursor:pointer; color:var(--muted); font:600 .7rem 'Inter'; } .tabs button.on { color:var(--ink); }
    .tabs em { margin-left:4px; padding:1px 6px; border-radius:99px; background:var(--primary); color:#fff; font-size:.6rem; font-style:normal; }
    .list { overflow-y:auto; padding:0 12px 14px; } .day { margin:14px 8px 6px; color:var(--muted); font:700 .68rem 'Inter'; letter-spacing:.08em; text-transform:uppercase; }
    .n { margin-bottom:6px; border-radius:16px; border:1px solid transparent; animation:fadeUp .4s var(--ease) backwards; animation-delay:calc(var(--i) * 40ms); transition:background .3s, border-color .3s; }
    .n.unread { background:#f5f7ff; border-color:#e0e7ff; } .n:hover { background:#f8fafc; } .n.open { border-color:#c7d2fe; box-shadow:0 12px 28px rgba(79,70,229,.1); }
    .row { width:100%; display:flex; gap:12px; align-items:flex-start; padding:12px; border:0; background:none; cursor:pointer; text-align:left; color:inherit; font:inherit; }
    .ico { width:40px; height:40px; flex:none; display:grid; place-items:center; border-radius:13px; background:#e0e7ff; font-size:1.1rem; transition:transform .35s var(--ease); } .n:hover .ico { transform:rotate(-8deg) scale(1.1); }
    [data-t='MESSAGE'] .ico { background:#fce7f3; } [data-t='DOCUMENT'] .ico { background:#fef3c7; } [data-t='ALERT'] .ico { background:#fee2e2; } [data-t='STATE'] .ico { background:#d1fae5; }
    .tx { flex:1; min-width:0; } .tx b { display:block; font-size:.88rem; line-height:1.3; } .tx small { display:block; margin-top:2px; color:var(--muted); font-size:.78rem; line-height:1.4; }
    .meta { display:grid; justify-items:end; gap:6px; color:var(--muted); font-size:.68rem; white-space:nowrap; } .dot { width:9px; height:9px; border-radius:50%; background:var(--primary); box-shadow:0 0 0 4px rgba(99,102,241,.2); }
    .more { padding:0 12px 14px 64px; animation:fadeUp .35s var(--ease); } blockquote { margin:0 0 10px; padding:10px 14px; border-left:3px solid var(--primary); border-radius:0 12px 12px 0; background:#f8fafc; color:#475569; font-size:.84rem; line-height:1.5; max-height:150px; overflow:auto; }
    .acts { display:flex; flex-wrap:wrap; gap:8px; } .act { padding:9px 14px; border:1.5px solid var(--line); border-radius:12px; background:#fff; cursor:pointer; color:var(--ink); font:600 .78rem 'Inter'; text-decoration:none; transition:transform .25s var(--ease), box-shadow .25s, border-color .25s; }
    .act:hover { transform:translateY(-2px); border-color:#c7d2fe; box-shadow:0 10px 22px rgba(79,70,229,.14); } .act.main { color:#fff; border-color:transparent; background:linear-gradient(135deg,#4f46e5,#7c3aed); } .act.wa { color:#fff; border-color:transparent; background:linear-gradient(135deg,#25d366,#128c7e); }
    .warn { margin:8px 0 0; color:#b45309; font-size:.75rem; } .empty { padding:46px 20px; text-align:center; color:var(--muted); }
    @keyframes panelIn { from { opacity:0; transform:translateY(-12px) scale(.94); } } @keyframes shake { 20%, 60% { transform:rotate(-14deg); } 40%, 80% { transform:rotate(14deg); } } @keyframes pop { 0% { transform:scale(0); } 60% { transform:scale(1.3); } }
    @media (max-width:640px) { .panel { position:fixed; left:10px; right:10px; top:84px; width:auto; } .more { padding-left:12px; } }
  `]
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private router = inject(Router);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private agency = inject(AgencyService);
  private contracts = inject(ContractService);
  private api = environment.apiUrl;
  private timer?: ReturnType<typeof setInterval>;
  ago = ago;

  items = signal<AppNotification[]>([]); unread = signal(0);
  open = signal(false); ring = signal(false);
  cat = signal('all'); expanded = signal<number | null>(null);
  msg = signal<any | null>(null); replied = signal(false);

  cats = [
    { key: 'all', label: 'Tout', types: [] as string[] }, { key: 'res', label: 'Résa.', types: ['RESERVATION', 'EXTENSION', 'STATE'] },
    { key: 'doc', label: 'Docs', types: ['DOCUMENT'] }, { key: 'msg', label: 'Messages', types: ['MESSAGE'] }, { key: 'alert', label: 'Alertes', types: ['ALERT'] }
  ];
  catIdx = computed(() => this.cats.findIndex(c => c.key === this.cat()));
  private inCat = (n: AppNotification, key: string) => key === 'all' || this.cats.find(c => c.key === key)!.types.includes(n.type);
  filtered = computed(() => this.items().filter(n => this.inCat(n, this.cat())));
  count = (key: string) => this.items().filter(n => !n.readAt && this.inCat(n, key)).length;

  groups = computed<Group[]>(() => {
    const now = new Date(), day = 864e5, today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const b: Group[] = [{ label: 'Aujourd’hui', items: [] }, { label: 'Hier', items: [] }, { label: 'Cette semaine', items: [] }, { label: 'Plus ancien', items: [] }];
    for (const n of this.filtered()) {
      const t = new Date(n.createdAt).getTime();
      (t >= today ? b[0] : t >= today - day ? b[1] : t >= today - 6 * day ? b[2] : b[3]).items.push(n);
    }
    return b.filter(g => g.items.length);
  });

  ngOnInit() { this.agency.load(); this.load(); this.timer = setInterval(() => this.load(), 30000); }
  ngOnDestroy() { clearInterval(this.timer); }

  load() {
    this.http.get<{ items: AppNotification[]; unread: number }>(`${this.api}/notifications`).subscribe({
      next: f => {
        if (f.unread > this.unread()) { this.ring.set(true); setTimeout(() => this.ring.set(false), 2200); }
        this.items.set(f.items); this.unread.set(f.unread);
      },
      error: () => {}
    });
  }
  toggle() { this.open.update(o => !o); if (this.open()) this.load(); }
  readAll() { this.http.post(`${this.api}/notifications/read-all`, null).subscribe(() => this.load()); }

  toggleItem(n: AppNotification) {
    const same = this.expanded() === n.id;
    this.expanded.set(same ? null : n.id);
    if (!n.readAt) {
      this.items.update(l => l.map(x => x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x));
      this.unread.update(u => Math.max(0, u - 1));
      this.http.post(`${this.api}/notifications/${n.id}/read`, null).subscribe({ error: () => this.load() });
    }
    if (!same && n.type === 'MESSAGE') this.loadMsg(n);
  }

  resId(n: AppNotification): number | null { const m = n.link?.match(/[?&]open=(\d+)/); return m && n.link.includes('reservations') ? +m[1] : null; }

  private loadMsg(n: AppNotification) {
    this.msg.set(null); this.replied.set(false);
    const m = n.link?.match(/[?&]open=(\d+)/);
    if (!m) { this.msg.set({ id: 0, message: 'Ouvrez la rubrique Messages pour lire le message complet.', email: (n.body.split('·')[1] ?? '').trim(), telephone: null, sujet: n.title, nomComplet: '' }); return; }
    this.http.get<any>(`${this.api}/contacts/${m[1]}`).subscribe({ next: c => this.msg.set(c), error: () => this.msg.set({ id: 0, message: n.body, email: '', telephone: null, sujet: n.title, nomComplet: '' }) });
  }
  mailHref(m: any) { return `mailto:${m.email}?subject=${encodeURIComponent('Re: ' + m.sujet)}&body=${encodeURIComponent('Bonjour ' + (m.nomComplet || '') + ',\n\n')}`; }
  waHref(m: any) { return m.telephone ? whatsappLink(m.telephone, this.agency.agency()?.countryCode ?? '', `Bonjour ${m.nomComplet || ''}, merci pour votre message « ${m.sujet} ». `) : null; }
  markReplied(m: any) { this.http.put(`${this.api}/contacts/${m.id}/status`, null, { params: { value: 'REPLIED' } }).subscribe(() => this.replied.set(true)); }

  /** tabs that are not built yet fall back to the dashboard */
  openLink(n: AppNotification) {
    this.open.set(false);
    const soon = /tab=(messages|depenses|impayes|equipe)/.test(n.link ?? '');
    this.router.navigateByUrl(soon || !n.link ? '/admin' : n.link);
  }
  contract(id: number) { this.contracts.pdf(id).subscribe(b => saveBlob(b, `contrat-${id}.pdf`)); }

  icon(t: string) { return ({ RESERVATION: '📅', EXTENSION: '⏱️', DOCUMENT: '🪪', STATE: '📹', MESSAGE: '💬', ALERT: '⚠️' } as Record<string, string>)[t] ?? '🔔'; }
  @HostListener('document:click', ['$event']) outside(e: Event) { if (!this.host.nativeElement.contains(e.target as Node)) this.open.set(false); }
}