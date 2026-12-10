import { Component, computed, input } from '@angular/core';
import { DepthDirective } from './cinematic';

export interface Bar3 { k: string; label: string; icon: string; v: number; color: string; }

@Component({
  selector: 'app-bars3d', standalone: true, imports: [DepthDirective],
  template: `
    <div class="scene" appDepth>
      <div class="stage3">
        <div class="row">
          @for (b of items(); track b.k; let i = $index) {
            <div class="item" [style.--i]="i" [style.--h]="h(b.v) + '%'" [style.--c]="b.color">
              <div class="area"><div class="col"><b class="val">{{ fmt()(b.v) }}</b></div></div>
              <span class="ic">{{ b.icon }}</span><small>{{ b.label }}</small>
            </div>
          }
        </div>
        <div class="shadow"></div>
      </div>
    </div>`,
  styles: [`
    .scene { height:290px; perspective:1000px; } .stage3 { position:relative; height:100%; transform-style:preserve-3d; transition:transform .25s ease-out;
      transform:rotateX(calc(var(--py, 0) * -5deg + 5deg)) rotateY(calc(var(--px, 0) * 9deg - 10deg)); }
    .row { position:relative; height:100%; display:flex; align-items:flex-end; gap:16px; padding:0 14px 6px; } .item { flex:1; min-width:0; height:100%; display:flex; flex-direction:column; align-items:center; }
    .area { flex:1; width:100%; min-height:0; display:flex; align-items:flex-end; justify-content:center; padding-top:34px; }
    .col { position:relative; width:min(46px, 70%); height:var(--h); min-height:6px; background:linear-gradient(var(--c), color-mix(in srgb, var(--c) 72%, #000)); transform-origin:bottom;
      animation:rise 1.1s var(--ease-cine) backwards; animation-delay:calc(var(--i) * 110ms); transition:filter .3s; }
    .col::before { content:''; position:absolute; left:0; bottom:100%; width:100%; height:13px; background:var(--c); filter:brightness(1.35); transform-origin:left bottom; transform:skewX(-45deg); }
    .col::after { content:''; position:absolute; left:100%; bottom:0; width:13px; height:100%; background:var(--c); filter:brightness(.66); transform-origin:left bottom; transform:skewY(-45deg); }
    .col:hover { filter:brightness(1.1); } .val { position:absolute; bottom:calc(100% + 20px); left:50%; transform:translateX(-50%); padding:3px 9px; border-radius:99px; background:#0b1220; color:#fff; font:700 .7rem 'Inter'; white-space:nowrap; }
    .ic { margin-top:10px; font-size:1.3rem; } small { max-width:100%; color:var(--muted); font-size:.68rem; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .shadow { position:absolute; left:4%; right:4%; bottom:34px; height:16px; border-radius:50%; background:radial-gradient(closest-side, rgba(15, 23, 42, .3), transparent); filter:blur(7px); z-index:-1; }
    @keyframes rise { from { transform:scaleY(0); } }
  `]
})
export class Bars3dComponent {
  items = input.required<Bar3[]>();
  fmt = input<(n: number) => string>(n => String(Math.round(n)));
  private max = computed(() => Math.max(1, ...this.items().map(b => b.v)));
  h = (v: number) => Math.max(5, Math.round(100 * v / this.max()));
}