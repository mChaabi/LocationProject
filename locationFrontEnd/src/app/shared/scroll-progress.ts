import { Component, HostListener, signal } from '@angular/core';

@Component({
  selector: 'app-scroll-progress', standalone: true,
  template: `<div class="sp" [style.transform]="'scaleX(' + p() + ')'"></div>`,
  styles: [`.sp { position:fixed; top:0; left:0; right:0; height:3px; z-index:2500; pointer-events:none; transform-origin:0 50%; transition:transform .1s linear;
    background:linear-gradient(90deg,#6366f1,#a855f7,#ec4899); box-shadow:0 0 12px rgba(168,85,247,.6); }`]
})
export class ScrollProgressComponent {
  p = signal(0);
  @HostListener('window:scroll') onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    this.p.set(max > 0 ? Math.min(1, scrollY / max) : 0);
  }
}