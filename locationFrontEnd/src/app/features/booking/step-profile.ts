import { Component, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth-service';
import { UserService } from '../../services/user-service';
import { apiError } from '../../shared/api-error';
import { ClientDocsComponent } from '../../shared/client-docs';
import { BookingStore } from './booking-store';

@Component({
  selector: 'app-step-profile', standalone: true, imports: [ReactiveFormsModule, ClientDocsComponent],
  template: `
    <header class="step-head">
      <span class="kicker">Étape 1</span>
      <h1>Votre dossier <em>conducteur</em></h1>
      <p>Saisi une seule fois : ces informations remplissent automatiquement votre contrat.</p>
    </header>

    <section class="progress">
      <div class="ringbox">
        <svg class="ring" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="26" class="bg"/>
          <circle cx="32" cy="32" r="26" class="fg" [attr.stroke-dashoffset]="163.4 * (1 - pct() / 100)"/>
        </svg>
        <b>{{ pct() }}%</b>
      </div>
      <div class="grow">
        <h3>{{ done() === 3 ? 'Dossier complet 🎉' : 'Dossier à compléter' }}</h3>
        <ul class="steps">
          @for (s of steps(); track s.label; let i = $index) {
            <li [class.ok]="s.ok" [style.--i]="i"><i>{{ s.ok ? '✓' : i + 1 }}</i>{{ s.label }}</li>
          }
        </ul>
      </div>
    </section>

    <form class="card" [formGroup]="form">
      <h3><span class="num">1</span> Coordonnées</h3>
      <label class="field" [class.ok]="f.adresse.valid" [class.bad]="f.adresse.touched && f.adresse.invalid">
        <input formControlName="adresse" placeholder=" " autocomplete="street-address">
        <span>Adresse complète</span><i class="tick">✓</i>
      </label>
      <div class="two">
        <label class="field" [class.ok]="f.numeroPermis.valid" [class.bad]="f.numeroPermis.touched && f.numeroPermis.invalid">
          <input formControlName="numeroPermis" placeholder=" ">
          <span>N° de permis de conduire</span><i class="tick">✓</i>
        </label>
        <label class="field fixed" [class.ok]="f.dateNaissance.valid">
          <input type="date" formControlName="dateNaissance" [max]="maxBirth">
          <span>Date de naissance (18 ans min.)</span><i class="tick">✓</i>
        </label>
      </div>
    </form>

    <h3 class="sec"><span class="num">2</span> Documents</h3>
    <app-client-docs [userId]="uid" mode="client" (itemsChange)="store.docs.set($event)" />

    @if (error()) { <p class="err">{{ error() }}</p> }

    <div class="dock" [class.ready]="missing().length === 0">
      <p>@if (missing().length) { Il manque : <b>{{ missing().join(', ') }}</b> } @else { ✓ Tout est prêt, vous pouvez continuer }</p>
      <button type="button" class="btn go" [disabled]="missing().length > 0 || saving()" (click)="save()">
        {{ saving() ? 'Enregistrement…' : 'Enregistrer et continuer' }}
      </button>
    </div>`,
  styles: [`
    .grow { flex:1; min-width:220px; } .sec { display:flex; align-items:center; gap:10px; margin:28px 0 12px; }
    .num { width:28px; height:28px; display:inline-grid; place-items:center; border-radius:50%; background:var(--ink); color:#fff; font:700 .8rem 'Inter'; }

    /* progress card */
    .progress { display:flex; align-items:center; gap:20px; flex-wrap:wrap; padding:22px; margin-bottom:22px; color:#fff; border-radius:var(--radius);
      background:linear-gradient(135deg,#0b1220,#312e81); box-shadow:0 24px 50px rgba(49,46,129,.3); animation:fadeUp .6s var(--ease) backwards; }
    .progress h3 { margin:0 0 10px; }
    .ringbox { position:relative; width:78px; height:78px; flex:none; } .ringbox b { position:absolute; inset:0; display:grid; place-items:center; font:800 .95rem 'Inter'; }
    .ring { width:100%; height:100%; transform:rotate(-90deg); } .ring circle { fill:none; stroke-width:6; } .ring .bg { stroke:rgba(255,255,255,.15); }
    .ring .fg { stroke:#a5b4fc; stroke-linecap:round; stroke-dasharray:163.4; transition:stroke-dashoffset .9s var(--ease); }
    .steps { list-style:none; display:flex; flex-wrap:wrap; gap:8px; margin:0; padding:0; }
    .steps li { display:flex; align-items:center; gap:8px; padding:6px 14px 6px 6px; border-radius:99px; background:rgba(255,255,255,.1); color:#c7d2fe; font:600 .8rem 'Inter';
      transition:background .4s, color .4s; animation:fadeUp .5s var(--ease) backwards; animation-delay:calc(var(--i) * 80ms); }
    .steps li i { width:22px; height:22px; display:grid; place-items:center; border-radius:50%; background:rgba(255,255,255,.18); font-style:normal; font-size:.7rem; }
    .steps li.ok { background:rgba(16,185,129,.28); color:#a7f3d0; } .steps li.ok i { background:#10b981; color:#fff; animation:pop .45s var(--ease); }

    /* form card */
    .card { display:grid; gap:14px; padding:24px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow);
      transition:transform .4s var(--ease), box-shadow .4s; animation:fadeUp .6s var(--ease) .1s backwards; }
    @media (hover:hover) { .card:hover { transform:translateY(-3px); box-shadow:0 22px 48px rgba(79,70,229,.12); } }
    .card h3 { display:flex; align-items:center; gap:10px; margin:0 0 4px; }
    .two { display:grid; grid-template-columns:1fr 1fr; gap:14px; }

    /* floating-label field */
    .field { position:relative; display:block; }
    .field input { width:100%; padding:24px 46px 8px 16px; border:2px solid var(--line); border-radius:14px; background:#fff; color:var(--ink); font:500 16px 'Inter';
      transition:border-color .3s, box-shadow .3s; }
    .field:hover input { border-color:#c7d2fe; } .field input:focus { border-color:var(--primary); box-shadow:0 0 0 5px rgba(79,70,229,.1); outline:0; }
    .field span { position:absolute; left:18px; top:50%; transform:translateY(-50%); color:var(--muted); font:500 .95rem 'Inter'; pointer-events:none; transition:all .25s var(--ease); }
    .field input:focus + span, .field input:not(:placeholder-shown) + span, .field.fixed span {
      top:13px; transform:none; font-size:.66rem; font-weight:700; letter-spacing:.05em; text-transform:uppercase; color:var(--primary); }
    .tick { position:absolute; right:14px; top:50%; width:24px; height:24px; margin-top:-12px; display:grid; place-items:center; border-radius:50%;
      background:#10b981; color:#fff; font:700 .75rem 'Inter'; font-style:normal; transform:scale(0); transition:transform .4s var(--ease); }
    .field.ok .tick { transform:scale(1); } .field.fixed .tick { right:44px; }
    .field.bad input { border-color:#fca5a5; animation:shake .4s var(--ease); }

    /* sticky action bar */
    .err { color:var(--danger); margin:14px 0 0; }
    .dock { position:sticky; bottom:calc(12px + env(safe-area-inset-bottom, 0px)); z-index:15; display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap;
      margin-top:22px; padding:14px 16px 14px 20px; border-radius:20px; background:rgba(255,255,255,.9); backdrop-filter:blur(14px); border:1px solid var(--line);
      box-shadow:0 18px 44px rgba(15,23,42,.16); transition:background .4s, border-color .4s; }
    .dock.ready { background:rgba(236,253,245,.94); border-color:#a7f3d0; }
    .dock p { flex:1; min-width:180px; margin:0; color:var(--muted); font-size:.85rem; } .dock b { color:var(--ink); }
    .go { position:relative; overflow:hidden; }
    .go::after { content:''; position:absolute; inset:0; background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.4),transparent 70%); transform:translateX(-120%); transition:transform .7s var(--ease); }
    .go:hover:not(:disabled)::after { transform:translateX(120%); }

    @keyframes pop { 0% { transform:scale(.3); } 60% { transform:scale(1.25); } }
    @keyframes shake { 20%, 60% { transform:translateX(-6px); } 40%, 80% { transform:translateX(6px); } }
    @media (max-width:640px) { .two { grid-template-columns:1fr; } .dock .btn { width:100%; } .progress { padding:18px; } }
  `]
})
export class StepProfileComponent {
  readonly store = inject(BookingStore);
  private auth = inject(AuthService);
  private users = inject(UserService);
  completed = output<void>();

  uid = String(this.auth.currentUser()!.id);
  saving = signal(false);
  error = signal('');
  maxBirth = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d.toISOString().slice(0, 10); })();

  form = inject(FormBuilder).nonNullable.group({
    adresse: ['', [Validators.required, Validators.minLength(6)]],
    numeroPermis: ['', [Validators.required, Validators.minLength(4)]],
    dateNaissance: ['', Validators.required]
  });
  f = this.form.controls;
  private vals = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  /** a refused document does not count */
  private hasDoc = (kind: string) => this.store.docs().some(d => d.kind === kind && d.review !== 'REJECTED');

  steps = computed(() => {
    const v = this.vals();
    return [
      { label: 'Coordonnées', ok: (v.adresse ?? '').trim().length >= 6 && (v.numeroPermis ?? '').trim().length >= 4 && !!v.dateNaissance },
      { label: 'Permis de conduire', ok: this.hasDoc('LICENSE') },
      { label: 'Pièce d’identité', ok: this.hasDoc('ID_CARD') }
    ];
  });
  done = computed(() => this.steps().filter(s => s.ok).length);
  pct = computed(() => Math.round(100 * this.done() / 3));
  missing = computed(() => {
    const [a, b, c] = this.steps().map(s => s.ok);
    return [!a && 'vos coordonnées', !b && 'un permis valide', !c && 'une pièce d’identité valide'].filter(Boolean) as string[];
  });

  constructor() {
    const u = this.auth.currentUser();
    if (u) this.form.patchValue({ adresse: u.adresse ?? '', numeroPermis: u.numeroPermis ?? '', dateNaissance: u.dateNaissance ?? '' });
  }

  save() {
    this.saving.set(true); this.error.set('');
    const body = this.form.getRawValue();
    this.users.updateProfile(this.uid, body).subscribe({
      next: u => {
        this.auth.updateUser({ ...this.auth.currentUser()!, ...u, ...body });
        this.saving.set(false); this.completed.emit();
      },
      error: e => { this.saving.set(false); this.error.set(apiError(e, 'Enregistrement impossible')); }
    });
  }
}