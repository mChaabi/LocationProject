import { Component, HostListener, signal } from '@angular/core';

@Component({
  selector: 'app-offline-banner', standalone: true,
  template: `@if (state() !== 'online') {
    <div class="bar" [class.back]="state() === 'back'">{{ state() === 'offline' ? '📡 Vous êtes hors ligne : certaines actions sont indisponibles' : '✅ Connexion rétablie' }}</div>
  }`,
  styles: [`
    .bar { position:fixed; z-index:1500; left:0; right:0; top:calc(72px + env(safe-area-inset-top, 0px)); padding:10px 16px; text-align:center; background:#78350f; color:#fff; font:600 .85rem 'Inter'; animation:slide .45s var(--ease) both; }
    .bar.back { background:#047857; } @keyframes slide { from { transform:translateY(-100%); opacity:0; } }
  `]
})
export class OfflineBannerComponent {
  state = signal<'online' | 'offline' | 'back'>(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online');
  @HostListener('window:offline') off() { this.state.set('offline'); }
  @HostListener('window:online') on() { this.state.set('back'); setTimeout(() => this.state.set('online'), 2400); }
}