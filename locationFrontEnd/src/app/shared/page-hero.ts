import { Component, computed, input } from '@angular/core';

const TONES: Record<string, [string, string]> = {
  indigo: ['#4f46e5', '#7c3aed'], sky: ['#0284c7', '#4f46e5'], teal: ['#0d9488', '#4f46e5'], rose: ['#e11d48', '#7c3aed']
};

@Component({
  selector: 'app-page-hero', standalone: true,
  template: `
    <header class="hero" [style.--h1]="c()[0]" [style.--h2]="c()[1]">
      <div class="txt">
        @if (eyebrow()) { <span class="eb">{{ eyebrow() }}</span> }
        <h1>{{ title() }} @if (accent()) { <em>{{ accent() }}</em> }</h1>
        @if (subtitle()) { <p>{{ subtitle() }}</p> }
        <div class="slot"><ng-content /></div>
      </div>
      <div class="art" aria-hidden="true"><i></i><i></i><i></i></div>
    </header>`,
  styles: [`
    :host { display:block; margin-bottom:24px; }
    .hero { position:relative; overflow:hidden; padding:38px 40px; border-radius:30px; color:#fff;
      background:radial-gradient(circle at 85% 15%, color-mix(in srgb, var(--h2) 75%, transparent), transparent 55%), radial-gradient(circle at 5% 120%, color-mix(in srgb, var(--h1) 60%, transparent), transparent 55%), linear-gradient(135deg,#0b1220,#111a3a);
      box-shadow:0 26px 60px rgba(15,23,42,.28); animation:fadeUp .6s var(--ease) backwards; }
    .txt { position:relative; z-index:2; max-width:660px; }
    .eb { display:inline-block; padding:5px 12px; border-radius:99px; background:rgba(255,255,255,.12); border:1px solid rgba(255,255,255,.18); font:700 .68rem 'Inter'; letter-spacing:.16em; }
    h1 { margin:14px 0 8px; font-size:clamp(1.9rem,4vw,2.7rem); line-height:1.1; letter-spacing:-.02em; }
    em { font-style:normal; background:linear-gradient(90deg,#c7d2fe,#f0abfc); -webkit-background-clip:text; background-clip:text; color:transparent; }
    p { margin:0; color:#c7d2fe; line-height:1.6; } .slot { margin-top:18px; display:flex; flex-wrap:wrap; gap:10px; }
    .art { position:absolute; right:-40px; top:-40px; bottom:-40px; width:320px; pointer-events:none; } .art i { position:absolute; border-radius:50%; border:1px solid rgba(255,255,255,.14); }
    .art i:nth-child(1) { width:260px; height:260px; right:10px; top:40px; background:radial-gradient(circle at 30% 30%, rgba(255,255,255,.18), transparent 65%); }
    .art i:nth-child(2) { width:150px; height:150px; right:130px; top:160px; } .art i:nth-child(3) { width:70px; height:70px; right:60px; top:30px; background:rgba(255,255,255,.08); }
    @media (max-width:700px) { .hero { padding:28px 22px; border-radius:24px; } .art { opacity:.35; } }
  `]
})
export class PageHeroComponent {
  eyebrow = input(''); title = input.required<string>(); accent = input(''); subtitle = input(''); tone = input('indigo');
  c = computed(() => TONES[this.tone()] ?? TONES['indigo']);
}