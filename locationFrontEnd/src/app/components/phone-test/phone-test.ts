import { Component, computed, effect, signal } from '@angular/core';
import { toDataURL } from 'qrcode';

type State = 'idle' | 'run' | 'ok' | 'fail';
interface Step { key: 'ip' | 'api' | 'web'; title: string; why: string; fix: string; state: State; }

const INITIAL: Step[] = [
  { key: 'ip', state: 'idle', title: 'Votre adresse IP',
    why: 'Le téléphone doit retrouver votre PC sur le réseau Wi‑Fi.',
    fix: 'Format attendu : quatre nombres, par exemple 192.168.0.14.' },
  { key: 'api', state: 'idle', title: 'Le backend est joignable',
    why: 'On contacte http://IP:8080/api/ping depuis ce PC. Si cela échoue ici, le téléphone échouera aussi.',
    fix: 'Backend démarré ? Pare-feu ouvert (commande 2) ? IP correcte ?' },
  { key: 'web', state: 'idle', title: 'Le frontend écoute le réseau',
    why: 'Par défaut ng serve n’écoute que ce PC. Il faut l’ouvrir au Wi‑Fi.',
    fix: 'Arrêtez ng serve (Ctrl+C) et relancez : ng serve --host 0.0.0.0' }
];

@Component({
  selector: 'app-phone-test', standalone: true,
  template: `
    <section class="page">
      <header class="head">
        <span class="kicker">Outil de test</span>
        <h1>Tester sur <em>mon téléphone</em></h1>
        <p>Trois vérifications automatiques, puis un QR code à scanner.</p>
      </header>

      <div class="bar"><i [style.width.%]="percent()"></i></div>

      <div class="card">
        <label>Adresse IP de votre PC (carte Wi‑Fi)
          <div class="row">
            <input [value]="ip()" (input)="setIp($any($event.target).value)" (keyup.enter)="run()" placeholder="192.168.0.14" inputmode="decimal">
            <button type="button" class="go" [disabled]="running()" (click)="run()">{{ running() ? 'Test en cours…' : 'Lancer le test' }}</button>
          </div>
        </label>
      </div>

      <ol class="steps">
        @for (s of steps(); track s.key; let i = $index) {
          <li class="step" [attr.data-s]="s.state" [style.--i]="i">
            <span class="ico">
              @switch (s.state) {
                @case ('ok') { <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg> }
                @case ('fail') { <b>✕</b> }
                @case ('run') { <u></u> }
                @default { <b>{{ i + 1 }}</b> }
              }
            </span>
            <div class="grow">
              <h3>{{ s.title }}</h3>
              <p>{{ s.why }}</p>
              @if (s.state === 'fail') { <p class="fix">👉 {{ s.fix }}</p> }
            </div>
          </li>
        }
      </ol>

      @if (ready()) {
        <section class="card qrbox">
          <h3>🎉 Tout est prêt : scannez avec le téléphone</h3>
          <div class="tabs" [style.--idx]="tab() === 'app' ? 0 : 1">
            <i></i>
            <button type="button" [class.on]="tab() === 'app'" (click)="tab.set('app')">📱 Ouvrir l’application</button>
            <button type="button" [class.on]="tab() === 'api'" (click)="tab.set('api')">🔌 Tester le backend</button>
          </div>
          <div class="qr"><img [src]="qr()" alt="QR code" width="240" height="240"><span class="scan"></span></div>
          <code class="url">{{ url() }}</code>
          <p class="hint">Ouvrez l’appareil photo du téléphone (même Wi‑Fi, données mobiles coupées) et visez le code.</p>
          <ul class="expect">
            @if (tab() === 'api') {
              <li>✅ Le téléphone affiche <b>{{ '{"ok":true…}' }}</b> : le backend est joignable.</li>
              <li>⏳ Il tourne dans le vide ? Pare-feu, Wi‑Fi invité ou « isolation des clients » du routeur.</li>
            } @else {
              <li>✅ La page d’accueil AutoDrive s’ouvre.</li>
              <li>✅ La <b>barre d’onglets</b> apparaît en bas de l’écran.</li>
              <li>✅ Voitures, connexion, signature au doigt et photo des documents fonctionnent.</li>
            }
          </ul>
        </section>
      }

      <section class="card tools">
        <h3>🧰 Les 3 commandes utiles</h3>
        @for (c of cmds; track c.label) {
          <div class="cmd">
            <small>{{ c.label }}</small>
            <div class="code"><code>{{ c.code }}</code>
              <button type="button" (click)="copy(c.code)">{{ copied() === c.code ? 'Copié ✓' : 'Copier' }}</button>
            </div>
          </div>
        }
      </section>
    </section>`,
  styles: [`
    .page { max-width:760px; margin:0 auto; padding:56px 20px 90px; }
    .head { text-align:center; margin-bottom:22px; animation:fadeUp .6s var(--ease) backwards; } .head p { color:var(--muted); }
    .bar { height:8px; margin-bottom:22px; border-radius:99px; background:#e2e8f0; overflow:hidden; }
    .bar i { display:block; height:100%; border-radius:99px; background:linear-gradient(90deg,var(--primary),var(--primary-2)); transition:width .8s var(--ease); }
    .card { padding:22px; margin-bottom:20px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow); animation:fadeUp .6s var(--ease) backwards; }
    label { display:grid; gap:10px; font:600 .85rem 'Inter'; color:var(--muted); }
    .row { display:flex; gap:10px; flex-wrap:wrap; }
    input { flex:1; min-width:180px; padding:14px; border:2px solid var(--line); border-radius:12px; font:500 16px 'Inter'; transition:border-color .3s, box-shadow .3s; }
    input:focus { border-color:var(--primary); box-shadow:0 0 0 5px rgba(79,70,229,.1); outline:0; }
    .go { padding:14px 22px; border:0; border-radius:12px; cursor:pointer; color:#fff; background:linear-gradient(135deg,var(--primary),var(--primary-2)); font:700 .9rem 'Inter'; transition:transform .25s var(--ease), box-shadow .25s; }
    .go:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 12px 26px rgba(79,70,229,.35); } .go:active { transform:scale(.97); } .go:disabled { opacity:.6; cursor:progress; }

    .steps { list-style:none; margin:0 0 20px; padding:0; display:grid; gap:12px; }
    .step { display:flex; gap:16px; padding:18px; background:var(--card); border:1px solid var(--line); border-radius:18px; box-shadow:var(--shadow);
      animation:fadeUp .6s var(--ease) backwards; animation-delay:calc(var(--i) * 120ms); transition:border-color .4s, background .4s, transform .4s var(--ease); }
    .step[data-s='run'] { border-color:#c7d2fe; background:#f5f7ff; transform:scale(1.01); }
    .step[data-s='ok'] { border-color:#a7f3d0; background:#f0fdf9; }
    .step[data-s='fail'] { border-color:#fecaca; background:#fff7f7; animation:shake .45s var(--ease); }
    .ico { width:42px; height:42px; flex:none; display:grid; place-items:center; border-radius:50%; background:#e2e8f0; color:#64748b; transition:background .4s; }
    .step[data-s='ok'] .ico { background:#10b981; animation:pop .5s var(--ease); } .step[data-s='fail'] .ico { background:#ef4444; color:#fff; }
    .ico svg { width:24px; height:24px; } .ico path { fill:none; stroke:#fff; stroke-width:3; stroke-linecap:round; stroke-linejoin:round; stroke-dasharray:26; stroke-dashoffset:26; animation:draw .5s var(--ease) .2s forwards; }
    .ico u { width:20px; height:20px; border:3px solid #c7d2fe; border-top-color:var(--primary); border-radius:50%; animation:spin .8s linear infinite; }
    .grow { flex:1; min-width:0; } h3 { margin:0 0 4px; } .grow p { margin:0; color:var(--muted); font-size:.9rem; } .fix { margin-top:8px !important; color:#b91c1c !important; font-weight:600; }

    .qrbox { text-align:center; } .tabs { position:relative; display:grid; grid-template-columns:1fr 1fr; padding:5px; margin:14px 0 20px; border-radius:99px; background:#e8ebf3; }
    .tabs i { position:absolute; top:5px; bottom:5px; left:5px; width:calc(50% - 5px); border-radius:99px; background:#fff; box-shadow:var(--shadow); transform:translateX(calc(var(--idx, 0) * 100%)); transition:transform .5s var(--ease); }
    .tabs button { position:relative; padding:11px 8px; border:0; background:none; cursor:pointer; color:var(--muted); font:600 .85rem 'Inter'; } .tabs button.on { color:var(--ink); }
    .qr { position:relative; width:240px; margin:0 auto 14px; padding:12px; border-radius:20px; background:#fff; border:1px solid var(--line); overflow:hidden; animation:pop .6s var(--ease); }
    .qr img { display:block; } .scan { position:absolute; left:0; right:0; height:3px; background:linear-gradient(90deg,transparent,var(--primary),transparent); box-shadow:0 0 16px var(--primary); animation:scan 2.4s ease-in-out infinite; }
    .url { display:inline-block; padding:8px 14px; border-radius:10px; background:#eef2ff; color:#3730a3; word-break:break-all; }
    .hint { color:var(--muted); font-size:.9rem; } .expect { list-style:none; margin:12px 0 0; padding:0; display:grid; gap:8px; text-align:left; color:#475569; font-size:.9rem; }

    .tools .cmd { margin-top:14px; } .tools small { display:block; margin-bottom:6px; color:var(--muted); font-weight:600; }
    .code { display:flex; gap:10px; align-items:center; padding:10px 12px; border-radius:12px; background:#0b1220; }
    .code code { flex:1; min-width:0; color:#a5b4fc; font-size:.8rem; overflow-x:auto; white-space:nowrap; }
    .code button { padding:7px 12px; border:0; border-radius:8px; cursor:pointer; background:rgba(255,255,255,.12); color:#fff; font:600 .75rem 'Inter'; transition:background .25s; } .code button:hover { background:rgba(255,255,255,.25); }

    @keyframes spin { to { transform:rotate(360deg); } } @keyframes draw { to { stroke-dashoffset:0; } }
    @keyframes pop { 0% { transform:scale(.4); } 60% { transform:scale(1.12); } }
    @keyframes shake { 20%, 60% { transform:translateX(-6px); } 40%, 80% { transform:translateX(6px); } }
    @keyframes scan { 0%, 100% { top:8px; } 50% { top:calc(100% - 11px); } }
  `]
})
export class PhoneTestComponent {
  ip = signal(this.load());
  steps = signal<Step[]>(INITIAL);
  running = signal(false);
  tab = signal<'app' | 'api'>('app');
  qr = signal('');
  copied = signal('');

  percent = computed(() => Math.round(100 * this.steps().filter(s => s.state === 'ok').length / this.steps().length));
  ready = computed(() => this.steps().every(s => s.state === 'ok'));
  url = computed(() => this.tab() === 'app' ? `http://${this.ip()}:4200` : `http://${this.ip()}:8080/api/ping`);

  cmds = [
    { label: '1 · Trouver l’IP du PC', code: 'ipconfig | findstr IPv4' },
    { label: '2 · Ouvrir le pare-feu (PowerShell en administrateur)', code: 'New-NetFirewallRule -DisplayName "AutoDrive dev" -Direction Inbound -Protocol TCP -LocalPort 4200,8080 -Action Allow' },
    { label: '3 · Lancer le frontend pour le réseau', code: 'ng serve --host 0.0.0.0' }
  ];

  constructor() {
    effect(() => {                                   // redraw the QR when the tab or the IP changes
      const u = this.url();
      if (this.ready()) toDataURL(u, { width: 240, margin: 1, color: { dark: '#0b1220', light: '#ffffff' } }).then(d => this.qr.set(d));
    });
  }

  setIp(v: string) { this.ip.set(v.trim()); try { localStorage.setItem('autodrive.testip', v.trim()); } catch { /* ignore */ } }
  private load() { try { return localStorage.getItem('autodrive.testip') ?? ''; } catch { return ''; } }
  private validIp(v: string) { return /^(\d{1,3}\.){3}\d{1,3}$/.test(v) && v.split('.').every(n => +n <= 255); }

  private set(key: Step['key'], state: State) { this.steps.update(l => l.map(s => s.key === key ? { ...s, state } : s)); }
  private pause(ms: number) { return new Promise(r => setTimeout(r, ms)); }

  /** "no-cors" resolves as soon as ANY answer arrives, and fails on timeout: enough to know the port is open */
  private async reach(url: string): Promise<boolean> {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 4000);
    try { await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: c.signal }); return true; }
    catch { return false; } finally { clearTimeout(t); }
  }

  async run() {
    this.steps.set(INITIAL.map(s => ({ ...s })));
    await this.pause(50);
    if (!this.validIp(this.ip())) { this.set('ip', 'fail'); return; }
    this.running.set(true);
    this.set('ip', 'ok'); await this.pause(500);

    this.set('api', 'run'); await this.pause(400);
    this.set('api', (await this.reach(`http://${this.ip()}:8080/api/ping`)) ? 'ok' : 'fail');

    this.set('web', 'run'); await this.pause(400);
    this.set('web', (await this.reach(`http://${this.ip()}:4200/`)) ? 'ok' : 'fail');
    this.running.set(false);
  }

  copy(text: string) {
    navigator.clipboard?.writeText(text).then(() => { this.copied.set(text); setTimeout(() => this.copied.set(''), 1600); });
  }
}