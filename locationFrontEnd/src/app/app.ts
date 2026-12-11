import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar';
import { FooterComponent } from './components/footer/footer';
import { DocViewerComponent } from './shared/doc-viewer';
import { ToastHostComponent } from './shared/toast-host';
import { BottomNavComponent } from './shared/bottom-nav';
import { ServerBannerComponent } from './shared/server-banner';
import { IntroComponent } from './shared/intro';
import { ScrollProgressComponent } from './shared/scroll-progress';
import { AuroraComponent } from './shared/ui3d';
import { installWhatsappLinks } from './shared/whatsapp';
import { installAutoDepth } from './shared/auto-depth';
import { installPerfGuard } from './shared/perf-guard';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavbarComponent, FooterComponent, DocViewerComponent, ToastHostComponent, BottomNavComponent, ServerBannerComponent, IntroComponent, ScrollProgressComponent, AuroraComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('locationFrontEnd');
  constructor() { installPerfGuard(); installAutoDepth(); installWhatsappLinks(); }
}
