import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-intro', standalone: true,
  template: `
    @if (show()) {
      <div class="intro" [class.out]="out()">
        <div class="curtain l"></div><div class="curtain r"></div>
        <div class="brand">
          <span class="logo">@for (ch of letters; track $index) { <i [style.--i]="$index">{{ ch }}</i> }</span>
          <span class="bar"></span>
        </div>
      </div>
    }`,
  styles: [`
    .intro { position:fixed; inset:0; z-index:9000; display:grid; place-items:center; pointer-events:none; }
    .curtain { position:absolute; top:0; bottom:0; width:50.5%; background:#0b1220; transition:transform .9s var(--ease-cine); } .l { left:0; } .r { right:0; }
    .out .l { transform:translateX(-101%); } .out .r { transform:translateX(101%); }
    .brand { position:relative; text-align:center; transition:opacity .45s, transform .6s var(--ease-cine); } .out .brand { opacity:0; transform:scale(1.12); }
    .logo { display:block; font:800 clamp(2.4rem,8vw,4.2rem) 'Inter'; letter-spacing:-.02em; color:#fff; }
    .logo i { display:inline-block; font-style:normal; opacity:0; transform:translateY(34px) scale(.8); filter:blur(8px);
      animation:letter .8s var(--ease-cine) forwards; animation-delay:calc(var(--i) * 60ms + 200ms); } .logo i:nth-child(n+5) { color:#818cf8; }
    .bar { display:block; width:0; height:3px; margin:14px auto 0; border-radius:3px; background:linear-gradient(90deg,#6366f1,#ec4899); animation:bar 1s var(--ease-cine) .6s forwards; }
    @keyframes letter { to { opacity:1; transform:none; filter:none; } } @keyframes bar { to { width:180px; } }
  `]
})
export class IntroComponent {
  letters = 'AutoDrive'.split('');
  show = signal(false); out = signal(false);
  constructor() {
    if (typeof sessionStorage === 'undefined' || sessionStorage.getItem('intro')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || (window as any).Capacitor?.isNativePlatform?.()) return;
    sessionStorage.setItem('intro', '1');
    this.show.set(true);
    setTimeout(() => this.out.set(true), 1500);
    setTimeout(() => this.show.set(false), 2500);
  }
}