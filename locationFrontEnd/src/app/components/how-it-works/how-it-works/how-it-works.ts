import { Component, ElementRef, HostListener, computed, signal, viewChild } from '@angular/core';

@Component({
  selector: 'app-how-it-works',
  standalone: true,
  template: ` <section class="how" #root>
    <div class="stage">
      <div class="txt">
        <span class="kicker">Comment ça marche</span>
        <h2>Trois étapes, <em>zéro paperasse</em></h2>
        <ol>
          @for (s of steps; track s.n; let i = $index) {
          <li [class.on]="active() === i" [class.done]="active() > i"></li>
          <li (click)="go(i)" role="button" [class.on]="active() === i" [class.done]="active() > i">
            <b>{{ s.n }}</b>
            <div>
              <h3>{{ s.t }}</h3>
              <p>{{ s.d }}</p>
            </div>
          </li>
          }
        </ol>
        @if (p() < .04) {
        <p class="hint">↓ Faites défiler pour découvrir les 3 étapes</p>
        }
        <div class="meter"><i [style.transform]="'scaleX(' + p() + ')'"></i></div>
      </div>
      <div class="vis">
        <div class="phone">
          <div class="scr" [class.on]="active() === 0">
            <h4>Vos dates</h4>
            <div class="cal">
              @for (d of cells; track d) {
              <i [class.r]="d >= 9 && d <= 14" [style.--k]="d - 9">{{ d + 1 }}</i> }
            </div>
            <div class="chip">6 jours · 480 €</div>
          </div>
          <div class="scr s1" [class.on]="active() === 1">
            <h4>Votre contrat</h4>
            <svg viewBox="0 0 220 80">
              <path d="M10 55 C30 5, 45 5, 50 40 S70 70, 90 30 S120 10, 130 45 S160 70, 210 20" />
            </svg>
            <div class="chip ok">✍️ Signé</div>
          </div>
          <div class="scr s2" [class.on]="active() === 2">
            <div class="road"><span class="car">🚗</span></div>
            <h4>Bonne route !</h4>
            <div class="chip ok">✓ Clés remises</div>
          </div>
        </div>
      </div>
    </div>
  </section>`,
  styles: [
    `
      .how {
        position: relative;
        height: 320vh;
      }
      .stage {
        position: sticky;
        top: 0;
        height: 100vh;
        max-width: 1200px;
        margin: 0 auto;
        padding: 0 24px;
        display: grid;
        grid-template-columns: 1.1fr 0.9fr;
        gap: 40px;
        align-items: center;
      }
      h2 {
        margin: 8px 0 28px;
        font-size: clamp(1.8rem, 4vw, 2.8rem);
      }
      ol {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 14px;
      }
      li {
        display: flex;
        gap: 16px;
        padding: 16px 18px;
        border-radius: 18px;
        border: 1px solid transparent;
        opacity: 0.4;
        transition: all 0.6s var(--ease-cine);
      }
      li.on {
        opacity: 1;
        background: #fff;
        border-color: var(--line);
        box-shadow: 0 18px 44px rgba(79, 70, 229, 0.14);
        transform: translateX(10px);
      }
      li.done {
        opacity: 0.7;
      }
      li b {
        width: 38px;
        height: 38px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: #e0e7ff;
        color: #4338ca;
        transition: all 0.5s;
      }
      li.on b {
        background: linear-gradient(135deg, #6366f1, #a855f7);
        color: #fff;
        transform: scale(1.12);
      }
      li h3 {
        margin: 0 0 4px;
      }
      li p {
        margin: 0;
        color: var(--muted);
      }
      .meter {
        height: 4px;
        margin-top: 26px;
        border-radius: 4px;
        background: #e2e8f0;
        overflow: hidden;
      }
      .meter i {
        display: block;
        height: 100%;
        transform-origin: 0 50%;
        background: linear-gradient(90deg, #6366f1, #ec4899);
      }
      .phone {
        position: relative;
        width: 270px;
        aspect-ratio: 9/18;
        margin: auto;
        padding: 12px;
        border-radius: 38px;
        background: #0b1220;
        box-shadow: 0 50px 90px rgba(79, 70, 229, 0.4);
      }
      .scr {
        position: absolute;
        inset: 12px;
        display: grid;
        align-content: start;
        gap: 14px;
        padding: 34px 16px 16px;
        border-radius: 28px;
        background: linear-gradient(180deg, #eef2ff, #fff);
        opacity: 0;
        transform: translateY(24px) scale(0.95);
        transition: all 0.8s var(--ease-cine);
      }
      .scr.on {
        opacity: 1;
        transform: none;
      }
      h4 {
        margin: 0;
      }
      .cal {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 5px;
      }
      .cal i {
        aspect-ratio: 1;
        display: grid;
        place-items: center;
        border-radius: 8px;
        background: #fff;
        color: #64748b;
        font: 600 0.62rem 'Inter';
        font-style: normal;
        transition: background 0.4s calc(var(--k, 0) * 90ms), color 0.4s calc(var(--k, 0) * 90ms);
      }
      .on .cal i.r {
        background: #6366f1;
        color: #fff;
      }
      .chip {
        justify-self: start;
        padding: 8px 14px;
        border-radius: 99px;
        background: #e0e7ff;
        color: #3730a3;
        font: 700 0.8rem 'Inter';
      }
      .chip.ok {
        background: #d1fae5;
        color: #047857;
      }
      .s1 path {
        fill: none;
        stroke: #4f46e5;
        stroke-width: 3;
        stroke-linecap: round;
        stroke-dasharray: 520;
        stroke-dashoffset: 520;
      }
      .s1.on path {
        animation: sign 1.8s var(--ease-cine) 0.3s forwards;
      }
      li {
        opacity: 0.6;
        cursor: pointer;
      }
      li:hover {
        opacity: 1;
        transform: translateX(6px);
      }
      .hint {
        margin-top: 18px;
        color: var(--muted);
        font-size: 0.85rem;
        animation: bob 1.8s ease-in-out infinite;
      }
      @keyframes bob {
        50% {
          transform: translateY(6px);
        }
      }
      .road {
        position: relative;
        height: 100px;
        border-radius: 16px;
        background: #0b1220;
        overflow: hidden;
      }
      .road::after {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        bottom: 22px;
        height: 3px;
        background: repeating-linear-gradient(90deg, #fff 0 16px, transparent 16px 32px);
        opacity: 0.5;
      }
      .car {
        position: absolute;
        left: -25%;
        top: 18px;
        font-size: 2.6rem;
      }
      .s2.on .car {
        animation: drive 2.4s var(--ease-cine) forwards;
      }
      @keyframes sign {
        to {
          stroke-dashoffset: 0;
        }
      }
      @keyframes drive {
        to {
          left: 72%;
        }
      }
      @media (max-width: 900px) {
        .stage {
          grid-template-columns: 1fr;
          gap: 18px;
          align-content: center;
        }
        .phone {
          width: 190px;
        }
        li p {
          display: none;
        }
        li.on p {
          display: block;
        }
      }
    `,
  ],
})
export class HowItWorksComponent {
  root = viewChild.required<ElementRef<HTMLElement>>('root');
  cells = Array.from({ length: 28 }, (_, i) => i);
  steps = [
    {
      n: 1,
      t: 'Choisissez vos dates',
      d: 'Un calendrier clair : les jours déjà réservés sont grisés, le prix se calcule en direct.',
    },
    {
      n: 2,
      t: 'Signez depuis votre téléphone',
      d: 'Contrat pré-rempli, signature au doigt, copie envoyée par e-mail et WhatsApp.',
    },
    {
      n: 3,
      t: 'Récupérez les clés et roulez',
      d: 'État du véhicule en photos et vidéo, confirmé en un clic. Aucun papier à imprimer.',
    },
  ];
  p = signal(0);
  active = computed(() => Math.min(2, Math.floor(this.p() * 3)));
  @HostListener('window:scroll') @HostListener('window:resize') update() {
    const r = this.root().nativeElement.getBoundingClientRect(),
      total = r.height - innerHeight;
    this.p.set(total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0);
  }
ngAfterViewInit() { this.update(); }
go(i: number) {
  const r = this.root().nativeElement, top = r.getBoundingClientRect().top + scrollY, total = r.offsetHeight - innerHeight;
  scrollTo({ top: top + total * ((i + .5) / 3), behavior: 'smooth' });
}
}
