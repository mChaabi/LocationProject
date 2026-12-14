import { Component, HostListener, input, output } from '@angular/core';
import { DepthDirective } from './cinematic';
import { PortalDirective } from './portal';

@Component({
  selector: 'app-tab-stage',
  standalone: true,
  imports: [DepthDirective],
  template: ` <header class="stage" appDepth>
    <div class="tx">
      <span class="ic">{{ icon() }}</span>
      <div>
        <h2>{{ title() }}</h2>
        <p>{{ subtitle() }}</p>
      </div>
    </div>
    <div class="acts"><ng-content /></div>
    <div class="deco" aria-hidden="true">
      <div class="l l1">
        <div class="cube">
          <i>{{ icon() }}</i
          ><i>{{ icon() }}</i
          ><i>{{ icon() }}</i
          ><i>{{ icon() }}</i
          ><i></i><i></i>
        </div>
      </div>
      <div class="l l2"><span class="orb"></span></div>
      <div class="l l3"><span class="ring"></span></div>
    </div>
  </header>`,
  styles: [
    `
      :host {
        display: block;
        margin-bottom: 22px;
      }
      .stage {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        flex-wrap: wrap;
        min-height: 128px;
        padding: 26px 230px 26px 30px;
        overflow: hidden;
        border-radius: 28px;
        color: #fff;
        background: radial-gradient(
            circle at 85% 20%,
            color-mix(in srgb, var(--a2, #a855f7) 70%, transparent),
            transparent 50%
          ),
          linear-gradient(135deg, #0b1220, color-mix(in srgb, var(--a1, #4338ca) 45%, #0b1220));
        box-shadow: 0 24px 50px rgba(15, 23, 42, 0.28);
      }
      .tx {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .ic {
        width: 56px;
        height: 56px;
        display: grid;
        place-items: center;
        border-radius: 18px;
        font-size: 1.6rem;
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.2);
      }
      h2 {
        margin: 0;
        font-size: 1.55rem;
      }
      p {
        margin: 3px 0 0;
        color: #c7d2fe;
        font-size: 0.9rem;
      }
      .acts {
        position: relative;
        z-index: 2;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .deco {
        position: absolute;
        right: 26px;
        top: 0;
        bottom: 0;
        width: 190px;
        perspective: 700px;
        pointer-events: none;
      }
      .l {
        position: absolute;
        transform: translate3d(
          calc(var(--px, 0) * var(--k) * 20px),
          calc(var(--py, 0) * var(--k) * 12px),
          0
        );
        transition: transform 0.3s ease-out;
      }
      .l1 {
        --k: 1.4;
        left: 60px;
        top: 50%;
        margin-top: -32px;
      }
      .l2 {
        --k: 2.4;
        right: 6px;
        top: 18px;
      }
      .l3 {
        --k: 0.8;
        left: 0;
        bottom: 10px;
      }
      .cube {
        position: relative;
        width: 64px;
        height: 64px;
        transform-style: preserve-3d;
        animation: cube 16s linear infinite;
        animation-play-state: paused;
      }
      .cube i {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 1.8rem;
        font-style: normal;
        border: 1px solid rgba(255, 255, 255, 0.35);
        background: rgba(129, 140, 248, 0.2);
      }
      .cube i:nth-child(1) {
        transform: translateZ(32px);
      }
      .cube i:nth-child(2) {
        transform: rotateY(90deg) translateZ(32px);
      }
      .cube i:nth-child(3) {
        transform: rotateY(180deg) translateZ(32px);
      }
      .cube i:nth-child(4) {
        transform: rotateY(-90deg) translateZ(32px);
      }
      .cube i:nth-child(5) {
        transform: rotateX(90deg) translateZ(32px);
      }
      .cube i:nth-child(6) {
        transform: rotateX(-90deg) translateZ(32px);
      }
      .orb {
        display: block;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: radial-gradient(circle at 30% 30%, #fff, #a5b4fc 40%, #6366f1);
        box-shadow: 0 0 30px rgba(129, 140, 248, 0.6);
      }
      .ring {
        display: block;
        width: 90px;
        height: 90px;
        border-radius: 50%;
        border: 3px solid rgba(255, 255, 255, 0.3);
        transform: rotateX(70deg);
      }
      /* animations run only while the mouse is over the header: no constant GPU work */
      .stage:hover .cube {
        animation-play-state: running;
      }
      @keyframes cube {
        to {
          transform: rotateX(360deg) rotateY(360deg);
        }
      }
      @media (max-width: 900px) {
        .stage {
          padding: 22px 20px;
        }
        .deco {
          display: none;
        }
      }
    `,
  ],
})
export class TabStageComponent {
  icon = input('📊');
  title = input.required<string>();
  subtitle = input('');
}

@Component({
  selector: 'app-modal3d',
  hostDirectives: [PortalDirective],
  standalone: true,
  template: ` <div class="scrim" (click)="closed.emit()"></div>
    <div class="m3" role="dialog" aria-modal="true" [style.max-width]="width()">
      <header>
        <h3>{{ title() }}</h3>
        <button type="button" class="x" (click)="closed.emit()" aria-label="Fermer">✕</button>
      </header>
      <div class="body"><ng-content /></div>
      <footer><ng-content select="[footer]" /></footer>
    </div>`,
  styles: [
    `
      .scrim {
        position: fixed;
        inset: 0;
        z-index: 4000;
        background: rgba(5, 8, 18, 0.62);
        backdrop-filter: blur(8px);
        animation: fadeIn 0.3s both;
      }
      .m3 {
        position: fixed;
        z-index: 4001;
        left: 50%;
        top: 50%;
        width: 94vw;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        transform: translate(-50%, -50%);
        background: #fff;
        border-radius: 28px;
        box-shadow: 0 60px 120px rgba(0, 0, 0, 0.5);
        animation: m3in 0.75s var(--ease-cine);
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 22px 24px 6px;
      }
      h3 {
        margin: 0;
        font-size: 1.2rem;
      }
      .x {
        width: 36px;
        height: 36px;
        border: 0;
        border-radius: 50%;
        background: #f1f5f9;
        cursor: pointer;
        transition: transform 0.4s var(--ease), background 0.3s;
      }
      .x:hover {
        background: #fee2e2;
        transform: rotate(90deg);
      }
      .body {
        overflow-y: auto;
        padding: 10px 24px;
      }
      footer {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 10px;
        padding: 14px 24px 22px;
      }
      @keyframes m3in {
        from {
          opacity: 0;
          transform: translate(-50%, -46%) perspective(1100px) rotateX(-16deg) scale(0.9);
          filter: blur(8px);
        }
      }
    `,
  ],
})
export class Modal3dComponent {
  title = input('');
  width = input('540px');
  closed = output<void>();
  @HostListener('document:keydown.escape') esc() {
    this.closed.emit();
  }
}

@Component({
  selector: 'app-switch',
  standalone: true,
  template: `<button
    type="button"
    class="sw"
    role="switch"
    [attr.aria-checked]="on()"
    [class.on]="on()"
    [disabled]="disabled()"
    (click)="toggled.emit(!on())"
  >
    <i></i>
  </button>`,
  styles: [
    `
      .sw {
        position: relative;
        width: 54px;
        height: 30px;
        flex: none;
        padding: 0;
        border: 0;
        border-radius: 99px;
        background: #cbd5e1;
        cursor: pointer;
        box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.2);
        transition: background 0.4s var(--ease);
      }
      .sw.on {
        background: linear-gradient(135deg, #059669, #10b981);
        box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.2), 0 0 18px rgba(16, 185, 129, 0.5);
      }
      i {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: radial-gradient(circle at 30% 30%, #fff, #e2e8f0);
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
        transition: transform 0.5s var(--ease-cine), width 0.2s;
      }
      .on i {
        transform: translateX(24px);
      }
      .sw:active i {
        width: 30px;
      }
      .on:active i {
        transform: translateX(18px);
      }
      .sw:disabled {
        opacity: 0.5;
        cursor: wait;
      }
    `,
  ],
})
export class SwitchComponent {
  on = input(false);
  disabled = input(false);
  toggled = output<boolean>();
}

@Component({
  selector: 'app-aurora',
  standalone: true,
  template: `<div class="a" aria-hidden="true"></div>`,
  styles: [
    `
      .a {
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        background: radial-gradient(
            60vmax 60vmax at 0% 0%,
            rgba(199, 210, 254, 0.55),
            transparent 60%
          ),
          radial-gradient(50vmax 50vmax at 100% 40%, rgba(251, 207, 232, 0.45), transparent 60%),
          radial-gradient(55vmax 55vmax at 30% 100%, rgba(186, 230, 253, 0.5), transparent 60%);
      }
    `,
  ],
})
export class AuroraComponent {}
