import { Component, inject } from '@angular/core';
import { ServerStatus } from '../core/server-status';

@Component({
  selector: 'app-server-banner', standalone: true,
  template: `
    @if (s.state() !== 'up') {
      <div class="srv" [class.back]="s.state() === 'back'" role="status">
        <div class="sig">
          @if (s.state() === 'down') { <i></i><i></i><i></i><i></i> } @else { <b>✓</b> }
        </div>
        <div class="txt">
          @if (s.state() === 'down') {
            <b>Serveur injoignable</b>
            <small>{{ s.checking() ? 'Vérification…' : 'Nouvelle tentative dans ' + s.countdown() + ' s' }}</small>
          } @else { <b>Connexion rétablie</b><small>Vos données se rechargent…</small> }
        </div>
        @if (s.state() === 'down') {
          <button type="button" [disabled]="s.checking()" (click)="s.retry()">{{ s.checking() ? '…' : 'Réessayer' }}</button>
        }
      </div>
    }`,
  styles: [`
    .srv { position:fixed; z-index:1600; left:50%; top:calc(84px + env(safe-area-inset-top, 0px)); width:min(560px, calc(100% - 24px)); transform:translateX(-50%);
      display:flex; align-items:center; gap:16px; padding:14px 16px 14px 18px; overflow:hidden; color:#fff; border-radius:18px;
      background:linear-gradient(135deg,#7f1d1d,#b91c1c); box-shadow:0 22px 50px rgba(127,29,29,.45); animation:drop .6s var(--ease) both; transition:background .6s; }
    .srv.back { background:linear-gradient(135deg,#047857,#10b981); box-shadow:0 22px 50px rgba(4,120,87,.4); }
    .srv::after { content:''; position:absolute; inset:0; pointer-events:none; transform:translateX(-120%);
      background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.18),transparent 65%); animation:sweep 2.4s ease-in-out infinite; }
    .sig { display:flex; align-items:flex-end; gap:3px; height:26px; flex:none; }
    .sig i { width:5px; border-radius:3px; background:#fecaca; animation:level 1.2s ease-in-out infinite; }
    .sig i:nth-child(1) { height:8px; } .sig i:nth-child(2) { height:13px; animation-delay:.15s; } .sig i:nth-child(3) { height:19px; animation-delay:.3s; } .sig i:nth-child(4) { height:26px; animation-delay:.45s; }
    .sig b { width:34px; height:34px; display:grid; place-items:center; border-radius:50%; background:#fff; color:#047857; animation:pop .55s var(--ease); }
    .txt { flex:1; min-width:0; } .txt b { display:block; } .txt small { opacity:.85; }
    button { padding:10px 18px; border:0; border-radius:12px; cursor:pointer; background:#fff; color:#991b1b; font:700 .85rem 'Inter'; transition:transform .25s var(--ease), box-shadow .25s; }
    button:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 10px 22px rgba(0,0,0,.25); } button:active { transform:scale(.96); } button:disabled { opacity:.7; }
    @keyframes drop { from { opacity:0; transform:translate(-50%,-30px) scale(.96); } }
    @keyframes sweep { to { transform:translateX(120%); } }
    @keyframes level { 0%, 100% { opacity:.35; transform:scaleY(.6); } 50% { opacity:1; transform:scaleY(1); } }
    @keyframes pop { 0% { transform:scale(.3); } 60% { transform:scale(1.2); } }
  `]
})
export class ServerBannerComponent { s = inject(ServerStatus); }