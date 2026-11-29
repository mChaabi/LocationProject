import { Component, computed, effect, input, signal, untracked } from '@angular/core';

@Component({
  selector: 'app-fuel-gauge', standalone: true,
  template: `
    <svg viewBox="0 0 200 125" role="img" [attr.aria-label]="'Carburant ' + value() + ' %'">
      <path class="track" d="M 20 100 A 80 80 0 0 1 180 100"/>
      <path class="fill" d="M 20 100 A 80 80 0 0 1 180 100" [style.stroke]="color()" [style.stroke-dashoffset]="251.3 * (1 - shown() / 100)"/>
      <g class="needle" [style.transform]="'rotate(' + (shown() * 1.8 - 90) + 'deg)'">
        <line x1="100" y1="100" x2="100" y2="38"/><circle cx="100" cy="100" r="7"/>
      </g>
      <text x="22" y="120">E</text><text x="178" y="120" text-anchor="end">F</text>
    </svg>
    <div class="val">{{ value() }}<span>%</span></div>`,
  styles: [`
    :host { display:block; max-width:220px; margin:0 auto; text-align:center; }
    svg { width:100%; height:auto; }
    .track, .fill { fill:none; stroke-width:14; stroke-linecap:round; } .track { stroke:#e2e8f0; }
    .fill { stroke-dasharray:251.3; transition:stroke-dashoffset 1.3s cubic-bezier(.22,1,.36,1), stroke .6s; }
    .needle { transform-origin:100px 100px; transition:transform 1.3s cubic-bezier(.34,1.56,.64,1); }
    .needle line { stroke:#0b1220; stroke-width:3; stroke-linecap:round; } .needle circle { fill:#0b1220; }
    text { font:700 11px 'Inter'; fill:#94a3b8; }
    .val { margin-top:-6px; font:800 1.6rem 'Inter'; letter-spacing:-.02em; } .val span { font-size:.9rem; color:var(--muted); }
  `]
})
export class FuelGaugeComponent {
  value = input(0);
  shown = signal(0);
  color = computed(() => { const v = this.value(); return v <= 20 ? '#ef4444' : v <= 50 ? '#f59e0b' : '#10b981'; });

  constructor() {
    effect(() => { const v = this.value(); untracked(() => requestAnimationFrame(() => this.shown.set(v))); });
  }
}