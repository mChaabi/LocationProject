import { Component, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { map } from 'rxjs';
import { AuthService } from '../../services/auth-service';
import { UserService } from '../../services/user-service';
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

    <div class="checks">
      @for (c of checks(); track c.label; let i = $index) {
        <span [class.ok]="c.ok" [style.--i]="i"><b>{{ c.ok ? '✓' : '○' }}</b> {{ c.label }}</span>
      }
    </div>

    <form class="card" [formGroup]="form">
      <h3>Coordonnées</h3>
      <input formControlName="adresse" placeholder="Adresse complète" autocomplete="street-address">
      <div class="two">
        <input formControlName="numeroPermis" placeholder="N° de permis de conduire">
        <label class="dob">Date de naissance<input type="date" formControlName="dateNaissance" [max]="maxBirth"></label>
      </div>
    </form>

    <h3 class="sec">Documents</h3>
    <app-client-docs [userId]="uid" mode="client" (itemsChange)="store.docs.set($event)" />

    @if (error()) { <p class="err">{{ error() }}</p> }
    <div class="cta">
      <button class="btn" [disabled]="form.invalid || !store.docsComplete() || saving()" (click)="save()">
        {{ saving() ? 'Enregistrement…' : 'Enregistrer et continuer' }}
      </button>
      @if (form.invalid || !store.docsComplete()) { <small>Complétez vos coordonnées et envoyez permis et pièce d’identité.</small> }
    </div>`,
  styles: [`
    .checks { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:20px; }
    .checks span { display:flex; gap:6px; padding:8px 14px; border-radius:99px; background:#eef2ff; color:#64748b; font:600 .8rem 'Inter'; transition:all .4s var(--ease); animation:fadeUp .5s var(--ease) backwards; animation-delay:calc(var(--i) * 80ms); }
    .checks span.ok { background:#d1fae5; color:#047857; }
    .card { display:grid; gap:12px; padding:24px; margin-bottom:22px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow); animation:fadeUp .6s var(--ease) .1s backwards; }
    .two { display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:end; } .dob { display:grid; gap:4px; font:600 .75rem 'Inter'; color:var(--muted); }
    input { width:100%; padding:14px; border:2px solid var(--line); border-radius:12px; font:inherit; transition:border .3s; } input:focus { border-color:var(--primary); outline:0; }
    .sec { margin:0 0 12px; } .err { color:var(--danger); } .cta { display:flex; align-items:center; gap:14px; flex-wrap:wrap; margin-top:22px; } .cta small { color:var(--muted); }
    @media (max-width:640px) { .two { grid-template-columns:1fr; } }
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
  private formOk = toSignal(this.form.statusChanges.pipe(map(s => s === 'VALID')), { initialValue: false });
  checks = computed(() => [
    { label: 'Coordonnées', ok: this.formOk() },
    { label: 'Permis de conduire', ok: this.store.docs().some(d => d.kind === 'LICENSE') },
    { label: 'Pièce d’identité', ok: this.store.docs().some(d => d.kind === 'ID_CARD') }
  ]);

  constructor() {
    const u = this.auth.currentUser();
    if (u) this.form.patchValue({ adresse: u.adresse ?? '', numeroPermis: u.numeroPermis ?? '', dateNaissance: u.dateNaissance ?? '' });
  }

  save() {
    this.saving.set(true); this.error.set('');
    this.users.updateProfile(this.uid, this.form.getRawValue()).subscribe({
      next: u => { this.auth.updateUser(u); this.saving.set(false); this.completed.emit(); },
      error: e => { this.saving.set(false); this.error.set(typeof e.error === 'string' ? e.error : 'Enregistrement impossible.'); }
    });
  }
}