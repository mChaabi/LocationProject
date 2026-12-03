import {
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { timeout } from 'rxjs';
import { MediaService } from '../services/media-service';
import { MediaItem, Review } from '../models/media';
import { ViewerService } from './viewer-service';
import { saveBlob } from './download';
import { Capacitor } from '@capacitor/core';

@Component({
  selector: 'app-doc-viewer',
  standalone: true,
  template: ` @if (viewer.item(); as m) {
    <div class="overlay" (click)="viewer.close()">
      <div class="box" (click)="$event.stopPropagation()">
        <header>
          <b class="name">{{ m.name }}</b>
          @if (m.ownerType !== 'RESERVATION') {
          <span [class]="'st ' + m.review">{{ labels[m.review] }}</span>
          }
          <div class="tools">
            @if (!isPdf()) {
            <button (click)="zoom(-0.25)" title="Zoom -">−</button>
            <button (click)="zoom(0.25)" title="Zoom +">+</button>
            <button (click)="rotate()" title="Pivoter">⟳</button>
            }
            <button (click)="download()" [disabled]="!raw()" title="Télécharger">⬇</button>
            <button (click)="viewer.close()" title="Fermer">✕</button>
          </div>
        </header>

        <div class="stage">
          @if (state() === 'loading') {
          <div class="wait"><i class="spin"></i>Chargement du document…</div>
          } @else if (state() === 'error') {
          <div class="wait">
            ⚠️ {{ error() }}<button class="soft" (click)="load(m)">Réessayer</button>
          </div>
          } @else if (isPdf()) { @if (native) {
          <div class="wait">
            📄 Document PDF<button class="ok" (click)="download()">Ouvrir le PDF</button>
          </div>
          } @else { <iframe [src]="safe()!" title="Document"></iframe> } } @else {
          <div class="imgwrap" (wheel)="onWheel($event)">
            <img
              [src]="raw()!"
              [alt]="m.name"
              [style.transform]="'scale(' + scale() + ') rotate(' + angle() + 'deg)'"
            />
          </div>
          }
        </div>

        @if (viewer.admin()) {
        <footer>
          @if (rejecting()) {
          <input
            [value]="note()"
            (input)="note.set($any($event.target).value)"
            placeholder="Motif du refus (photo floue, document expiré…)"
          />
          <button class="no" [disabled]="!note().trim()" (click)="review('REJECTED')">
            Confirmer le refus
          </button>
          <button class="soft" (click)="rejecting.set(false)">Annuler</button>
          } @else {
          <button class="ok" (click)="review('VERIFIED')">✓ Valider le document</button>
          <button class="no" (click)="rejecting.set(true)">✕ Refuser</button>
          }
        </footer>
        }
      </div>
    </div>
    }`,
  styles: [
    `
      .overlay {
        position: fixed;
        inset: 0;
        z-index: 4000;
        display: grid;
        place-items: center;
        padding: 20px;
        background: rgba(11, 18, 32, 0.82);
        backdrop-filter: blur(6px);
        animation: fadeIn 0.25s both;
      }
      .box {
        width: min(1000px, 100%);
        max-height: 100%;
        display: flex;
        flex-direction: column;
        background: #fff;
        border-radius: 20px;
        overflow: hidden;
        animation: zoomIn 0.4s var(--ease) backwards;
      }
      @keyframes zoomIn {
        from {
          opacity: 0;
          transform: scale(0.92);
        }
      }
      header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 18px;
        border-bottom: 1px solid var(--line);
      }
      .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .tools {
        display: flex;
        gap: 6px;
      }
      .tools button {
        width: 36px;
        height: 36px;
        border: 0;
        border-radius: 10px;
        background: var(--bg);
        cursor: pointer;
        transition: transform 0.25s var(--ease), background 0.25s;
      }
      .tools button:hover:not(:disabled) {
        background: #e0e7ff;
        transform: translateY(-2px);
      }
      .tools button:disabled {
        opacity: 0.4;
      }
      .stage {
        min-height: 260px;
        background: #f1f3f9;
        overflow: auto;
        display: grid;
      }
      .imgwrap {
        display: grid;
        place-items: center;
        padding: 16px;
        overflow: auto;
      }
      img {
        max-width: 100%;
        max-height: 70vh;
        transition: transform 0.3s var(--ease);
        transform-origin: center;
      }
      iframe {
        width: 100%;
        height: 70vh;
        border: 0;
      }
      .wait {
        display: grid;
        gap: 14px;
        place-items: center;
        align-content: center;
        padding: 60px;
        color: var(--muted);
        text-align: center;
      }
      .spin {
        width: 34px;
        height: 34px;
        border: 3px solid #c7d2fe;
        border-top-color: var(--primary);
        border-radius: 50%;
        animation: rot 0.8s linear infinite;
      }
      @keyframes rot {
        to {
          transform: rotate(360deg);
        }
      }
      footer {
        display: flex;
        gap: 10px;
        align-items: center;
        flex-wrap: wrap;
        padding: 14px 18px;
        border-top: 1px solid var(--line);
      }
      footer input {
        flex: 1;
        min-width: 200px;
        padding: 12px;
        border: 2px solid var(--line);
        border-radius: 12px;
        font: inherit;
      }
      footer input:focus {
        border-color: var(--primary);
        outline: 0;
      }
      .ok,
      .no {
        padding: 12px 20px;
        border: 0;
        border-radius: 12px;
        cursor: pointer;
        font: 700 0.9rem 'Inter';
        transition: transform 0.25s var(--ease);
      }
      .ok {
        background: #10b981;
        color: #fff;
      }
      .no {
        background: #fee2e2;
        color: #b91c1c;
      }
      .ok:hover,
      .no:hover:not(:disabled) {
        transform: translateY(-2px);
      }
      .no:disabled {
        opacity: 0.5;
      }
    `,
  ],
})
export class DocViewerComponent implements OnDestroy {
  readonly viewer = inject(ViewerService);
  private media = inject(MediaService);
  private sanitizer = inject(DomSanitizer);
  native = Capacitor.isNativePlatform();

  labels: Record<Review, string> = {
    PENDING: 'En vérification',
    VERIFIED: 'Vérifié',
    REJECTED: 'Refusé',
  };
  state = signal<'loading' | 'ready' | 'error'>('loading');
  error = signal('');
  raw = signal<string | null>(null);
  scale = signal(1);
  angle = signal(0);
  rejecting = signal(false);
  note = signal('');
  isPdf = computed(() => this.viewer.item()?.contentType === 'application/pdf');
  safe = computed(() => {
    const r = this.raw();
    return r ? this.sanitizer.bypassSecurityTrustResourceUrl(r) : null;
  });
  private loadedId = '';

  constructor() {
    effect(() => {
      const m = this.viewer.item();
      untracked(() => {
        if (!m) {
          this.cleanup();
          this.loadedId = '';
        } else if (m.id !== this.loadedId) this.load(m);
      });
    });
  }

  load(m: MediaItem) {
    this.loadedId = m.id;
    this.cleanup();
    this.state.set('loading');
    this.scale.set(1);
    this.angle.set(0);
    this.rejecting.set(false);
    this.note.set('');
    this.media
      .blob(m.id)
      .pipe(timeout(20000))
      .subscribe({
        next: (b) => {
          this.raw.set(URL.createObjectURL(b));
          this.state.set('ready');
        },
        error: async (e) => {
          this.state.set('error');
          let detail = '';
          if (e?.error instanceof Blob) {
            try {
              detail = (await e.error.text()).slice(0, 140);
            } catch {
              /* ignore */
            }
          }
          this.error.set(
            e?.name === 'TimeoutError'
              ? 'Le serveur met trop de temps à répondre.'
              : e?.status === 0
              ? 'Le serveur ne répond pas : backend arrêté ou problème CORS.'
              : e?.status === 404
              ? this.viewer.admin()
                ? "Le fichier n'existe plus sur le serveur : demandez au client de le renvoyer."
                : 'Ce fichier a été perdu sur le serveur. Fermez cette fenêtre, supprimez-le puis envoyez-le à nouveau.'
              : 'Erreur lors du chargement du document.'
          );
        },
      });
  }

  review(v: Review) {
    const m = this.viewer.item();
    if (!m) return;
    this.media.review(m.id, v, v === 'REJECTED' ? this.note().trim() : undefined).subscribe((u) => {
      this.viewer.changed(u);
      this.rejecting.set(false);
      this.note.set('');
    });
  }

  zoom(d: number) {
    this.scale.update((s) => Math.min(4, Math.max(0.5, s + d)));
  }
  rotate() {
    this.angle.update((a) => (a + 90) % 360);
  }
  onWheel(e: WheelEvent) {
    e.preventDefault();
    this.zoom(e.deltaY < 0 ? 0.15 : -0.15);
  }
  async download() {
    const r = this.raw(),
      m = this.viewer.item();
    if (!r || !m) return;
    saveBlob(await (await fetch(r)).blob(), m.name);
  }
  @HostListener('document:keydown.escape') onEsc() {
    if (this.viewer.item()) this.viewer.close();
  }

  private cleanup() {
    const r = this.raw();
    if (r) URL.revokeObjectURL(r);
    this.raw.set(null);
  }
  ngOnDestroy() {
    this.cleanup();
  }
}
