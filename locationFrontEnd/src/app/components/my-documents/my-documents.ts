import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../services/auth-service';
import { ClientDocsComponent } from '../../shared/client-docs';
import { PageHeroComponent } from '../../shared/page-hero';
import { MediaItem } from '../../models/media';

const REQUIRED = [
  { kind: 'LICENSE', label: 'Permis de conduire', icon: '🪪', tip: 'Recto et verso, en cours de validité' },
  { kind: 'ID_CARD', label: 'Pièce d’identité', icon: '🆔', tip: 'CIN ou passeport, recto et verso' }
];
const LABELS: Record<string, string> = { TODO: 'À envoyer', WAIT: 'En vérification', OK: 'Vérifié', KO: 'Refusé : renvoyez-le', LOST: 'Fichier perdu : renvoyez-le' };

@Component({
  selector: 'app-my-documents', standalone: true, imports: [ClientDocsComponent, PageHeroComponent],
  template: `
    <section class="page">
      <app-page-hero eyebrow="MON ESPACE" title="Mes" accent="documents" subtitle="Envoyez votre permis et votre pièce d’identité pour accélérer la remise des clés." tone="teal">
        <div class="kp"><span><b>{{ sent() }}/2</b> envoyés</span><span><b>{{ verified() }}</b> vérifié(s)</span></div>
      </app-page-hero>

      <div class="req">
        @for (r of required; track r.kind; let i = $index) {
          <article class="rq" [attr.data-s]="state(r.kind)" [style.--i]="i">
            <span class="ic">{{ r.icon }}</span>
            <div class="grow"><b>{{ r.label }}</b><small>{{ r.tip }}</small></div>
            <span class="st">{{ state(r.kind) === 'OK' ? '✓ ' : '' }}{{ labels[state(r.kind)] }}</span>
          </article>
        }
      </div>

      <div class="prog"><div class="bar"><i [style.width.%]="verified() * 50 + (sent() - verified()) * 25"></i></div>
        <small>Les documents sont vérifiés par l’agence, en général sous 24 h.</small></div>

      <app-client-docs [userId]="uid" mode="client" (itemsChange)="items.set($event)" />

      <ul class="tips">
        <li>📸 Photo nette, les 4 coins visibles, sans reflet</li>
        <li>📄 Formats acceptés : JPG, PNG ou PDF (10 Mo maximum)</li>
        <li>🔒 Vos documents ne sont visibles que par vous et l’agence</li>
      </ul>
    </section>`,
  styles: [`
    .page { max-width:820px; margin:0 auto; padding:34px 22px 90px; } .grow { flex:1; min-width:0; }
    .kp span { padding:7px 14px; border-radius:99px; background:rgba(255,255,255,.12); border:1px solid rgba(255,255,255,.16); font-size:.82rem; } .kp b { font-size:1rem; }
    .req { display:grid; gap:12px; margin-bottom:16px; }
    .rq { display:flex; align-items:center; gap:14px; padding:16px 18px; background:var(--card); border:1px solid var(--line); border-radius:20px; box-shadow:var(--shadow); animation:fadeUp .5s var(--ease) backwards; animation-delay:calc(var(--i) * 80ms); }
    .ic { width:48px; height:48px; display:grid; place-items:center; border-radius:15px; background:#eef2ff; font-size:1.4rem; } .rq small { display:block; color:var(--muted); }
    .st { padding:6px 13px; border-radius:99px; background:#e2e8f0; color:#334155; font:700 .74rem 'Inter'; white-space:nowrap; }
    .rq[data-s='WAIT'] .st { background:#fef3c7; color:#92400e; } .rq[data-s='OK'] .st { background:#d1fae5; color:#047857; } .rq[data-s='KO'] .st, .rq[data-s='LOST'] .st { background:#fee2e2; color:#b91c1c; }
    .rq[data-s='OK'] { border-color:#a7f3d0; } .rq[data-s='KO'], .rq[data-s='LOST'] { border-color:#fecaca; }
    .prog { margin-bottom:22px; } .bar { height:9px; border-radius:99px; background:#e2e8f0; overflow:hidden; } .bar i { display:block; height:100%; border-radius:99px; background:linear-gradient(90deg,#14b8a6,#10b981); transition:width .8s var(--ease); } .prog small { color:var(--muted); }
    .tips { list-style:none; margin:24px 0 0; padding:18px 20px; display:grid; gap:8px; background:#f8fafc; border:1px solid var(--line); border-radius:18px; color:#475569; font-size:.88rem; }
    @media (max-width:560px) { .rq { flex-wrap:wrap; } }
  `]
})
export class MyDocumentsComponent {
  uid = String(inject(AuthService).currentUser()!.id);
  items = signal<MediaItem[]>([]);
  required = REQUIRED; labels = LABELS;
  private kinds = REQUIRED.map(r => r.kind);
  sent = computed(() => this.kinds.filter(k => this.items().some(i => i.kind === k)).length);
  verified = computed(() => this.kinds.filter(k => this.items().some(i => i.kind === k && i.review === 'VERIFIED')).length);
  state(kind: string): 'TODO' | 'WAIT' | 'OK' | 'KO' | 'LOST' {
    const l = this.items().filter(i => i.kind === kind) as any[];
    if (!l.length) return 'TODO';
    if (l.some(i => i.review === 'VERIFIED' && !i.missing)) return 'OK';
    if (l.some(i => i.review === 'PENDING' && !i.missing)) return 'WAIT';
    return l.every(i => i.missing) ? 'LOST' : 'KO';
  }
}