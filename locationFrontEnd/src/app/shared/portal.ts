import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

@Directive({ selector: '[appPortal]', standalone: true })
export class PortalDirective implements OnInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() { if (typeof document !== 'undefined') document.body.appendChild(this.el); }
  ngOnDestroy() { this.el.remove(); }
}