import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { MediaService } from '../services/media-service';
import { MediaItem, MediaKind, Review } from '../models/media';
import { SecureImgComponent } from './secure-img';
import { UploaderComponent } from './uploader';
import { ViewerService } from './viewer-service';

@Component({
  selector: 'app-client-docs',
  standalone: true,
  imports: [UploaderComponent, SecureImgComponent],
  template: ` <div class="slots">
    @for (s of slots; track s.kind; let i = $index) {
    <section class="slot" [style.--i]="i">
      <header>
        <span class="ico">{{ s.icon }}</span>
        <div class="grow">
          <b>{{ s.title }}</b
          ><small>{{ s.hint }}</small>
        </div>
        <span class="count" [class.ok]="by()[s.kind].length">{{
          by()[s.kind].length ? '✓' : '○'
        }}</span>
      </header>
      <div class="files">
        @for (m of by()[s.kind]; track m.id) {
        <article class="file">
          @if (m.missing) {
          <span class="st lost">⚠️ Fichier perdu · supprimez-le et renvoyez-le</span>
          }
          <button
            type="button"
            class="thumb"
            (click)="open(m)"
            [attr.aria-label]="'Ouvrir ' + m.name"
          >
            @if (m.contentType === 'application/pdf') { <span>📄</span> } @else {
            <app-secure-img [id]="m.id" [alt]="m.name" /> }
          </button>
          <div class="info">
            <span class="name">{{ m.name }}</span>
            <span [class]="'st ' + m.review">{{ label[m.review] }}</span>
            @if (m.review === 'REJECTED') {
            <small class="why"
              >Motif : {{ m.note || 'document illisible' }}@if (mode() === 'client') { · merci d’en
              envoyer un autre }</small
            >
            }
          </div>
          <div class="acts">
            <button type="button" class="b" (click)="open(m)" title="Ouvrir">👁</button>
            @if (mode() === 'admin' && m.review !== 'VERIFIED') {
            <button type="button" class="b ok" (click)="verify(m)" title="Valider">✓</button> } @if
            (mode() === 'client') {
            <button type="button" class="b" (click)="remove(m)" title="Supprimer">🗑️</button> }
          </div>
        </article>
        } @empty {
        <p class="none">Aucun document envoyé</p>
        }
      </div>
      @if (mode() === 'client') {
      <app-uploader
        ownerType="USER"
        [ownerId]="userId()"
        [kind]="s.kind"
        icon="📎"
        accept="image/*,application/pdf"
        label="Ajouter un fichier"
        hint="Image ou PDF · 10 Mo max"
        (uploaded)="added($event)"
      />
      }
    </section>
    }
  </div>`,
  styles: [
    `
      .slots {
        display: grid;
        gap: 18px;
      }
      .slot {
        padding: 20px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 18px;
        animation: fadeUp 0.6s var(--ease) backwards;
        animation-delay: calc(var(--i) * 100ms);
      }
      .slot > header {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 14px;
      }
      .slot small {
        display: block;
        color: var(--muted);
      }
      .ico {
        width: 46px;
        height: 46px;
        display: grid;
        place-items: center;
        font-size: 1.4rem;
        border-radius: 14px;
        background: #eef2ff;
      }
      .grow {
        flex: 1;
        min-width: 0;
      }
      .count {
        width: 30px;
        height: 30px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: #f1f5f9;
        color: #94a3b8;
        font-weight: 700;
        transition: all 0.4s var(--ease);
      }
      .count.ok {
        background: #d1fae5;
        color: #047857;
        animation: pop 0.5s var(--ease);
      }
      @keyframes pop {
        0% {
          transform: scale(0.4);
        }
        60% {
          transform: scale(1.25);
        }
      }
      .files {
        display: grid;
        gap: 10px;
        margin-bottom: 14px;
      }
      .file {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px;
        border: 1px solid var(--line);
        border-radius: 14px;
        animation: fadeUp 0.4s var(--ease) backwards;
      }
      .thumb {
        flex: none;
        width: 72px;
        height: 54px;
        padding: 0;
        border: 0;
        border-radius: 10px;
        overflow: hidden;
        cursor: zoom-in;
        background: #eef2ff;
        display: grid;
        place-items: center;
        font-size: 1.5rem;
        transition: transform 0.3s var(--ease);
      }
      .thumb:hover {
        transform: scale(1.06);
      }
      .info {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 4px;
        justify-items: start;
      }
      .name {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 0.85rem;
        font-weight: 600;
      }
      .why {
        color: #b91c1c;
        font-size: 0.76rem;
      }
      .none {
        margin: 0;
        color: var(--muted);
        font-size: 0.85rem;
      }
      .acts {
        display: flex;
        gap: 6px;
      }
      .b {
        width: 36px;
        height: 36px;
        border: 0;
        border-radius: 10px;
        background: var(--bg);
        cursor: pointer;
        transition: transform 0.25s var(--ease), background 0.25s;
      }
      .b:hover {
        transform: translateY(-2px);
        background: #e0e7ff;
      }
      .b.ok {
        background: #d1fae5;
        color: #047857;
        font-weight: 700;
      }
    `,
  ],
})
export class ClientDocsComponent {
  private media = inject(MediaService);
  private viewer = inject(ViewerService);

  userId = input.required<string>();
  mode = input<'admin' | 'client'>('client');
  itemsChange = output<MediaItem[]>();

  items = signal<MediaItem[]>([]);
  label: Record<Review, string> = {
    PENDING: 'En vérification',
    VERIFIED: 'Vérifié',
    REJECTED: 'Refusé',
  };
  slots: { kind: MediaKind; title: string; icon: string; hint: string }[] = [
    {
      kind: 'LICENSE',
      title: 'Permis de conduire',
      icon: '🪪',
      hint: 'Recto et verso, photo nette',
    },
    { kind: 'ID_CARD', title: 'Pièce d’identité / passeport', icon: '🛂', hint: 'Image ou PDF' },
  ];
  by = computed<Record<string, MediaItem[]>>(() => ({
    LICENSE: this.items().filter((i) => i.kind === 'LICENSE'),
    ID_CARD: this.items().filter((i) => i.kind === 'ID_CARD'),
  }));

  constructor() {
    effect(() => this.media.list('USER', this.userId()).subscribe((l) => this.set(l)));
  }

  private set(l: MediaItem[]) {
    this.items.set(l);
    this.itemsChange.emit(l);
  }
  private replace(u: MediaItem) {
    this.set(this.items().map((x) => (x.id === u.id ? u : x)));
  }

  open(m: MediaItem) {
    this.viewer.open(m, { admin: this.mode() === 'admin', onChange: (u) => this.replace(u) });
  }
  verify(m: MediaItem) {
    this.media.review(m.id, 'VERIFIED').subscribe((u) => this.replace(u));
  }
  added(m: MediaItem) {
    this.set([m, ...this.items()]);
  }
  remove(m: MediaItem) {
    if (confirm('Supprimer ce document ?'))
      this.media.remove(m.id).subscribe(() => this.set(this.items().filter((x) => x.id !== m.id)));
  }
}
