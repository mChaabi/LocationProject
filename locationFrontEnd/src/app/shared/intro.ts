import { Component, OnDestroy, OnInit, signal } from '@angular/core';

@Component({
  selector: 'app-intro',
  standalone: true,
  template: ` @if (show()) {
    <div class="intro" [class.out]="leaving()" (click)="skip()" role="presentation">
      <div class="half t"></div>
      <div class="half b"></div>
      <div class="core">
        <div class="logo"><span class="a">Auto</span><span class="d">Drive</span></div>
        <div class="road"><span class="car">🚗</span></div>
        <p class="tag">Location de voitures premium</p>
        <div class="bar"><i></i></div>
      </div>
      <button type="button" class="skip" (click)="skip(); $event.stopPropagation()">
        Passer ›
      </button>
    </div>
    }`,
  styles: [
    `
      .intro {
        position: fixed;
        inset: 0;
        z-index: 9000;
        display: grid;
        place-items: center;
        overflow: hidden;
        cursor: pointer;
      }
      .half {
        position: absolute;
        left: 0;
        right: 0;
        height: 50%;
        background: #070b16;
        transition: transform 0.8s cubic-bezier(0.77, 0, 0.18, 1);
      }
      .half.t {
        top: 0;
        background: radial-gradient(circle at 70% 100%, #1e1b4b, #070b16 70%);
      }
      .half.b {
        bottom: 0;
        background: radial-gradient(circle at 30% 0%, #1e1b4b, #070b16 70%);
      }
      .core {
        position: relative;
        text-align: center;
        color: #fff;
        transition: opacity 0.45s, transform 0.8s;
      }
      .logo {
        display: flex;
        justify-content: center;
        overflow: hidden;
        font: 800 clamp(2.6rem, 9vw, 5rem) 'Inter';
        letter-spacing: -0.03em;
      }
      .a {
        animation: inL 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) 0.3s backwards;
      }
      .d {
        color: #818cf8;
        animation: inR 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) 0.3s backwards;
      }
      @keyframes inL {
        from {
          transform: translateX(-70px);
          opacity: 0;
        }
      }
      @keyframes inR {
        from {
          transform: translateX(70px);
          opacity: 0;
        }
      }
      .road {
        position: relative;
        width: min(300px, 70vw);
        height: 2px;
        margin: 20px auto 16px;
        background: rgba(255, 255, 255, 0.12);
        border-radius: 2px;
      }
      .road::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, transparent, #818cf8);
        transform-origin: left;
        animation: draw 1.8s ease-in-out 0.9s backwards;
      }
      @keyframes draw {
        from {
          transform: scaleX(0);
        }
      }
      .car {
        position: absolute;
        top: -20px;
        left: 0;
        font-size: 1.5rem;
        opacity: 0;
        transform: scaleX(-1);
        animation: drive 1.8s ease-in-out 0.9s forwards;
      }
      @keyframes drive {
        0% {
          left: 0;
          opacity: 1;
        }
        100% {
          left: calc(100% - 24px);
          opacity: 1;
        }
      }
      .tag {
        margin: 0;
        color: #c7d2fe;
        font: 600 0.75rem 'Inter';
        letter-spacing: 0.22em;
        text-transform: uppercase;
        animation: up 0.8s ease 1.7s backwards;
      }
      @keyframes up {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
      }
      .bar {
        width: min(220px, 60vw);
        height: 3px;
        margin: 24px auto 0;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 3px;
        overflow: hidden;
      }
      .bar i {
        display: block;
        height: 100%;
        background: linear-gradient(90deg, #6366f1, #c084fc);
        transform-origin: left;
        animation: fill 3.3s linear 0.4s backwards;
      }
      @keyframes fill {
        from {
          transform: scaleX(0);
        }
      }
      .skip {
        position: absolute;
        top: 22px;
        right: 22px;
        z-index: 3;
        padding: 9px 16px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 99px;
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
        cursor: pointer;
        font: 600 0.8rem 'Inter';
      }
      .out .half.t {
        transform: translateY(-101%);
      }
      .out .half.b {
        transform: translateY(101%);
      }
      .out .core,
      .out .skip {
        opacity: 0;
      }
      .out .core {
        transform: scale(1.12);
      }
    `,
  ],
})
export class IntroComponent implements OnInit, OnDestroy {
  show = signal(false);
  leaving = signal(false);
  private timers: ReturnType<typeof setTimeout>[] = [];

  ngOnInit() {
    if (typeof window === 'undefined') return;
    const calm =
      document.documentElement.dataset['fx'] === 'lite' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || sessionStorage.getItem('intro') || location.pathname.startsWith('/admin')) return;
    sessionStorage.setItem('intro', '1');
    this.show.set(true);
    this.timers.push(setTimeout(() => this.skip(), 4300));
  }
  skip() {
    if (this.leaving()) return;
    this.leaving.set(true);
    this.timers.forEach(clearTimeout);
    this.timers = [setTimeout(() => this.show.set(false), 850)];
  }
  ngOnDestroy() {
    this.timers.forEach(clearTimeout);
  }
}
