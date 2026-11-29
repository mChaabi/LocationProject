import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-car-diagram', standalone: true,
  template: `
    <svg viewBox="0 0 220 400" role="img" aria-label="Schéma du véhicule" [class.ro]="readonly()">
      <defs><clipPath id="carClip"><rect x="45" y="25" width="130" height="350" rx="62"/></clipPath></defs>
      @for (w of wheels; track $index) {
        <rect class="zone wheel" [class.hit]="has('wheels')" [class.sel]="selected() === 'wheels'"
              [attr.x]="w.x" [attr.y]="w.y" width="20" height="62" rx="8" (click)="pick('wheels')"><title>Jantes</title></rect>
      }
      <rect class="body" x="45" y="25" width="130" height="350" rx="62"/>
      <g clip-path="url(#carClip)">
        <rect class="zone" [class.hit]="has('front')" [class.sel]="selected() === 'front'" x="45" y="25" width="130" height="100" (click)="pick('front')"><title>Avant</title></rect>
        <rect class="zone" [class.hit]="has('rear')" [class.sel]="selected() === 'rear'" x="45" y="275" width="130" height="100" (click)="pick('rear')"><title>Arrière</title></rect>
        <rect class="zone" [class.hit]="has('left')" [class.sel]="selected() === 'left'" x="45" y="125" width="34" height="150" (click)="pick('left')"><title>Côté gauche</title></rect>
        <rect class="zone" [class.hit]="has('right')" [class.sel]="selected() === 'right'" x="141" y="125" width="34" height="150" (click)="pick('right')"><title>Côté droit</title></rect>
      </g>
      <rect class="zone" [class.hit]="has('roof')" [class.sel]="selected() === 'roof'" x="79" y="140" width="62" height="120" rx="16" (click)="pick('roof')"><title>Toit</title></rect>
      <path class="glass" d="M82 128 Q110 112 138 128 L132 142 L88 142 Z"/>
      <path class="glass" d="M88 258 L132 258 L138 272 Q110 288 82 272 Z"/>
      <text x="110" y="16" text-anchor="middle">AVANT</text>
    </svg>`,
  styles: [`
    :host { display:block; max-width:220px; margin:0 auto; }
    svg { width:100%; height:auto; overflow:visible; }
    text { font:700 10px 'Inter'; fill:#94a3b8; letter-spacing:.12em; }
    .body { fill:#fff; stroke:#c7d2fe; stroke-width:3; filter:drop-shadow(0 12px 18px rgba(79,70,229,.18)); }
    .zone { fill:transparent; stroke:transparent; cursor:pointer; transition:fill .3s, stroke .3s; }
    svg:not(.ro) .zone:hover { fill:rgba(99,102,241,.2); }
    .ro .zone { cursor:default; }
    .zone.wheel { fill:#1e293b; }
    .zone.sel { fill:rgba(79,70,229,.3); stroke:#4f46e5; stroke-width:2.5; }
    .zone.hit { fill:rgba(239,68,68,.42); stroke:#ef4444; stroke-width:2; animation:pulse 1.8s ease-in-out infinite; }
    .zone.wheel.hit { fill:#ef4444; }
    .glass { fill:#e0e7ff; stroke:#c7d2fe; stroke-width:1.5; pointer-events:none; }
    @keyframes pulse { 50% { fill:rgba(239,68,68,.15); } }
  `]
})
export class CarDiagramComponent {
  zones = input<string[]>([]);            // zones with damage
  selected = input<string | null>(null);
  readonly = input(false);
  picked = output<string>();

  wheels = [{ x: 25, y: 70 }, { x: 175, y: 70 }, { x: 25, y: 268 }, { x: 175, y: 268 }];
  has(z: string) { return this.zones().includes(z); }
  pick(z: string) { if (!this.readonly()) this.picked.emit(z); }
}