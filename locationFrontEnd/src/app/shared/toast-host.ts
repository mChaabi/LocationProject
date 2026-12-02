import { Component, inject } from '@angular/core';
import { ToastService } from '../services/toast-service';

@Component({
  selector: 'app-toast-host',
  standalone: true,
  template: ` <div class="host" aria-live="polite">
    @for (t of toasts.toasts(); track t.id) {
    <div [class]="'toast ' + t.kind" [class.out]="t.leaving" (click)="toasts.dismiss(t.id)">
      <span class="ic">{{
        t.kind === 'error' ? '⛔' : t.kind === 'warn' ? '⚠️' : t.kind === 'success' ? '✅' : 'ℹ️'
      }}</span>
      <span>{{ t.text }}</span>
    </div>
    }
  </div>`,
  styles: [
    `
      .host {
        position: fixed;
        z-index: 5000;
        top: calc(84px + env(safe-area-inset-top));
        right: 16px;
        display: grid;
        gap: 10px;
        width: min(380px, calc(100vw - 32px));
        pointer-events: none;
      }
      .toast {
        position: relative;
        overflow: hidden;
        display: flex;
        gap: 12px;
        align-items: center;
        padding: 14px 16px;
        border-radius: 14px;
        background: #0b1220;
        color: #fff;
        font: 500 0.9rem 'Inter';
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.35);
        pointer-events: auto;
        cursor: pointer;
        animation: in 0.45s var(--ease) both;
      }
      .toast.out {
        animation: out 0.26s ease-in both;
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateX(40px) scale(0.95);
        }
      }
      @keyframes out {
        to {
          opacity: 0;
          transform: translateX(40px);
        }
      }
      .toast.error {
        background: #7f1d1d;
      }
      .toast.warn {
        background: #78350f;
      }
      .toast.success {
        background: #064e3b;
      }
      .toast::after {
        content: '';
        position: absolute;
        left: 0;
        bottom: 0;
        width: 100%;
        height: 3px;
        background: rgba(255, 255, 255, 0.55);
        transform-origin: left;
        animation: life 4.5s linear both;
      }
      @keyframes life {
        to {
          transform: scaleX(0);
        }
      }
      @media (max-width: 640px) {
        .host {
          top: auto;
          bottom: calc(16px + env(safe-area-inset-bottom));
          right: 16px;
        }
      }
    `,
  ],
})
export class ToastHostComponent {
  readonly toasts = inject(ToastService);
}
