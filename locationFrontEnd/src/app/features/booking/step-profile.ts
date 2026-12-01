import { Component, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { map } from 'rxjs';
import { AuthService } from '../../services/auth-service';
import { UserService } from '../../services/user-service';
import { ClientDocsComponent } from '../../shared/client-docs';
import { BookingStore } from './booking-store';
import { apiError } from '../../shared/api-error';

@Component({
  selector: 'app-step-profile',
  standalone: true,
  imports: [ReactiveFormsModule, ClientDocsComponent],
  template: ` <header class="step-head">
      <span class="kicker">Étape 1</span>
      <h1>Votre dossier <em>conducteur</em></h1>
      <p>Saisi une seule fois : ces informations remplissent automatiquement votre contrat.</p>
    </header>

    <div class="checks">
      @for (c of checks(); track c.label; let i = $index) {
        <span [class.ok]="c.ok" [style.--i]="i"
          ><b>{{ c.ok ? '✓' : '○' }}</b> {{ c.label }}</span
        >
      }
    </div>

    <form class="card" [formGroup]="form">
      <h3>Coordonnées</h3>
      <input
        formControlName="adresse"
        placeholder="Adresse complète"
        autocomplete="street-address"
      />
      <div class="two">
        <input formControlName="numeroPermis" placeholder="N° de permis de conduire" />
        <label class="dob"
          >Date de naissance<input type="date" formControlName="dateNaissance" [max]="maxBirth"
        /></label>
      </div>
    </form>

    <h3 class="sec">Documents</h3>
    <app-client-docs [userId]="uid" mode="client" (itemsChange)="store.docs.set($event)" />

    @if (error()) {
      <p class="err">{{ error() }}</p>
    }
    <div class="cta">
      <button class="btn" [disabled]="missing().length > 0 || saving()" (click)="save()">
        {{ saving() ? 'Enregistrement…' : 'Enregistrer et continuer' }}
      </button>
      @if (missing().length) {
        <small>Il manque : {{ missing().join(', ') }}</small>
      }
    </div>`,
  styles: [
    `
      .page {
        max-width: 1200px;
        margin: 0 auto;
        padding: 56px 24px 80px;
      }
      .head {
        text-align: center;
        margin-bottom: 36px;
        animation: fadeUp 0.7s var(--ease) backwards;
      }
      .head h1 {
        font-size: clamp(2rem, 4vw, 3rem);
      }
      .head p {
        color: var(--muted);
      }
      .range {
        display: flex;
        gap: 12px;
        align-items: center;
        justify-content: center;
        width: fit-content;
        margin: 0 auto 24px;
        padding: 12px 20px;
        border-radius: 99px;
        background: #eef2ff;
        color: #3730a3;
        animation: fadeUp 0.6s var(--ease) backwards;
      }
      .range a {
        color: var(--primary);
        font-weight: 600;
      }
      .toolbar {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: center;
        margin-bottom: 36px;
        animation: fadeUp 0.7s var(--ease) 0.1s backwards;
      }
      .toolbar input {
        flex: 1;
        max-width: 340px;
        padding: 13px 18px;
        border: 2px solid var(--line);
        border-radius: 99px;
        font: inherit;
      }
      .toolbar input:focus {
        border-color: var(--primary);
        outline: 0;
      }
      .toolbar button {
        padding: 12px 20px;
        border-radius: 99px;
        border: 2px solid var(--line);
        background: #fff;
        cursor: pointer;
        font: 600 0.85rem 'Inter';
        text-transform: capitalize;
        transition: all 0.3s var(--ease);
      }
      .toolbar button.on {
        background: var(--ink);
        color: #fff;
        border-color: var(--ink);
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
        gap: 28px;
      }
      .skeleton {
        height: 400px;
        border-radius: var(--radius);
        background: linear-gradient(90deg, #eceef6 25%, #f6f7fb 50%, #eceef6 75%);
        background-size: 200% 100%;
        animation: shimmer 1.4s infinite;
      }
      @keyframes shimmer {
        to {
          background-position: -200% 0;
        }
      }
      .empty {
        grid-column: 1/-1;
        text-align: center;
        color: var(--muted);
        padding: 40px;
      }
    `,
  ],
})
export class StepProfileComponent {
  readonly store = inject(BookingStore);
  private auth = inject(AuthService);
  private users = inject(UserService);
  completed = output<void>();

  uid = String(this.auth.currentUser()!.id);
  saving = signal(false);
  error = signal('');
  maxBirth = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().slice(0, 10);
  })();

  form = inject(FormBuilder).nonNullable.group({
    adresse: ['', [Validators.required, Validators.minLength(6)]],
    numeroPermis: ['', [Validators.required, Validators.minLength(4)]],
    dateNaissance: ['', Validators.required],
  });
  private formOk = toSignal(this.form.statusChanges.pipe(map((s) => s === 'VALID')), {
    initialValue: false,
  });
  checks = computed(() => [
    { label: 'Coordonnées', ok: this.formOk() },
    { label: 'Permis de conduire', ok: this.store.docs().some((d) => d.kind === 'LICENSE') },
    { label: 'Pièce d’identité', ok: this.store.docs().some((d) => d.kind === 'ID_CARD') },
  ]);

  constructor() {
    const u = this.auth.currentUser();
    if (u)
      this.form.patchValue({
        adresse: u.adresse ?? '',
        numeroPermis: u.numeroPermis ?? '',
        dateNaissance: u.dateNaissance ?? '',
      });
  }

  private vals = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  missing = computed(() => {
    const v = this.vals(),
      m: string[] = [];
    if ((v.adresse ?? '').trim().length < 6) m.push('l’adresse');
    if ((v.numeroPermis ?? '').trim().length < 4) m.push('le n° de permis');
    if (!v.dateNaissance) m.push('la date de naissance');
    if (!this.store.docs().some((d) => d.kind === 'LICENSE')) m.push('le fichier du permis');
    if (!this.store.docs().some((d) => d.kind === 'ID_CARD'))
      m.push('le fichier de la pièce d’identité');
    return m;
  });

  save() {
    this.saving.set(true);
    this.error.set('');
    const body = this.form.getRawValue();
    this.users.updateProfile(this.uid, body).subscribe({
      next: (u) => {
        this.auth.updateUser({ ...this.auth.currentUser()!, ...u, ...body }); // never depends on the server answer
        this.saving.set(false);
        this.completed.emit();
      },
      error: (e) => {
        this.saving.set(false);
        this.error.set(apiError(e, 'Enregistrement impossible'));
      },
    });
  }
}
