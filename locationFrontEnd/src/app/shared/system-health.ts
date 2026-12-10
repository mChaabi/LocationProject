import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { apiError } from './api-error';

interface Check {
  key: string;
  label: string;
  status: 'OK' | 'WARN' | 'ERROR';
  detail: string;
  fix: string;
}
interface Health {
  checks: Check[];
  notifyEmail: string | null;
}

@Component({
  selector: 'app-system-health',
  standalone: true,
  template: ` <section class="health">
    <div class="hh">
      <h3>🩺 Santé de l’application</h3>
      <button class="soft" (click)="load()">↻ Vérifier</button>
    </div>
    @if (data(); as d) {
    <ul>
      @for (c of d.checks; track c.key; let i = $index) {
      <li [class]="'chk ' + c.status" [style.--i]="i">
        <span class="dot">{{ c.status === 'OK' ? '✓' : c.status === 'WARN' ? '!' : '✕' }}</span>
        <div class="grow">
          <b>{{ c.label }}</b
          ><small>{{ c.detail }}</small
          >@if (c.fix) { <em>👉 {{ c.fix }}</em> } @if (c.key === 'files' && c.status === 'ERROR') {
          <button class="soft" (click)="clean()">🧹 Nettoyer</button>
          <button type="button" class="soft" [disabled]="recovering()" (click)="recover()">
            {{ recovering() ? 'Recherche…' : '🔎 Récupérer les fichiers perdus' }}</button
          >}
        </div>
      </li>
      }
    </ul>
    <div class="notify">
      <label
        >E-mail qui reçoit les notifications (le vôtre)
        <input
          type="email"
          [value]="email()"
          (input)="email.set($any($event.target).value)"
          placeholder="vous@exemple.com"
      /></label>
      <button class="btn" [disabled]="!valid()" (click)="save()">Enregistrer</button>
      <button class="soft" [disabled]="testing()" (click)="test()">
        {{ testing() ? 'Envoi…' : '✉️ Envoyer un e-mail de test' }}
      </button>
    </div>
    @if (result(); as r) {
    <p class="res" [class.ok]="r.ok">{{ r.ok ? '✅' : '❌' }} {{ r.message }}</p>
    } } @else if (failed()) {
    <p class="res">❌ {{ failed() }}</p>
    } @else {
    <div class="sk"></div>
    }
  </section>`,
  styles: [
    `
      .health {
        padding: 22px;
        margin-bottom: 20px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: var(--radius);
        box-shadow: var(--shadow);
        animation: fadeUp 0.6s var(--ease) backwards;
      }
      .hh {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }
      .hh h3 {
        margin: 0;
      }
      ul {
        list-style: none;
        margin: 0 0 16px;
        padding: 0;
        display: grid;
        gap: 8px;
      }
      .chk {
        display: flex;
        gap: 12px;
        padding: 12px 14px;
        border-radius: 14px;
        background: #ecfdf5;
        animation: fadeUp 0.4s var(--ease) backwards;
        animation-delay: calc(var(--i) * 60ms);
      }
      .chk.WARN {
        background: #fef3c7;
      }
      .chk.ERROR {
        background: #fee2e2;
      }
      .dot {
        width: 28px;
        height: 28px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: #10b981;
        color: #fff;
        font-weight: 700;
      }
      .WARN .dot {
        background: #f59e0b;
      }
      .ERROR .dot {
        background: #ef4444;
      }
      .grow {
        flex: 1;
        min-width: 0;
      }
      small {
        display: block;
        color: #475569;
        word-break: break-all;
      }
      em {
        display: block;
        margin-top: 2px;
        font-style: normal;
        font-size: 0.82rem;
      }
      .notify {
        display: grid;
        gap: 10px;
      }
      .notify label {
        display: grid;
        gap: 6px;
        font: 600 0.8rem 'Inter';
        color: var(--muted);
      }
      .notify input {
        padding: 13px;
        border: 2px solid var(--line);
        border-radius: 12px;
        font: inherit;
      }
      .notify input:focus {
        border-color: var(--primary);
        outline: 0;
      }
      .res {
        padding: 12px 14px;
        border-radius: 12px;
        background: #fee2e2;
        color: #b91c1c;
        animation: fadeUp 0.4s var(--ease) backwards;
      }
      .res.ok {
        background: #d1fae5;
        color: #047857;
      }
      .sk {
        height: 120px;
        border-radius: 14px;
        background: linear-gradient(90deg, #eceef6 25%, #f6f7fb 50%, #eceef6 75%);
        background-size: 200% 100%;
        animation: sh 1.4s infinite;
      }
      @keyframes sh {
        to {
          background-position: -200% 0;
        }
      }
    `,
  ],
})
export class SystemHealthComponent implements OnInit {
  private http = inject(HttpClient);
  private api = 'http://localhost:8080/api/system';
  data = signal<Health | null>(null);
  failed = signal('');
  email = signal('');
  testing = signal(false);
  result = signal<{ ok: boolean; message: string } | null>(null);
  valid = computed(() => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.email().trim()));

  ngOnInit() {
    this.load();
  }

  load() {
    this.failed.set('');
    this.http.get<Health>(`${this.api}/health`).subscribe({
      next: (d) => {
        this.data.set(d);
        if (!this.email()) this.email.set(d.notifyEmail ?? '');
      },
      error: (e) => this.failed.set(apiError(e, 'Lecture impossible')),
    });
  }

  clean() {
    if (
      !confirm(
        'Supprimer les enregistrements dont le fichier est introuvable ? Les clients devront les renvoyer.'
      )
    )
      return;
    this.http.post<{ removed: number }>(`${this.api}/clean-missing`, null).subscribe({
      next: (r) => {
        this.result.set({ ok: true, message: `${r.removed} enregistrement(s) supprimé(s).` });
        this.load();
      },
      error: (e) => this.result.set({ ok: false, message: apiError(e, 'Nettoyage impossible') }),
    });
  }
  save() {
    this.http.put<Health>(`${this.api}/notify-email`, { email: this.email().trim() }).subscribe({
      next: (d) => {
        this.data.set(d);
        this.result.set({ ok: true, message: 'Adresse enregistrée.' });
      },
      error: (e) =>
        this.result.set({ ok: false, message: apiError(e, 'Enregistrement impossible') }),
    });
  }
  test() {
    this.testing.set(true);
    this.result.set(null);
    this.http.post<{ ok: boolean; message: string }>(`${this.api}/test-email`, null).subscribe({
      next: (r) => {
        this.testing.set(false);
        this.result.set(r);
        this.load();
      },
      error: (e) => {
        this.testing.set(false);
        this.result.set({ ok: false, message: apiError(e, 'Test impossible') });
      },
    });
  }

  recovering = signal(false);
  recover() {
    this.recovering.set(true);
    this.http.post<any>(`${this.api}/recover-files`, null).subscribe({
      next: (r) => {
        this.recovering.set(false);
        this.result.set({
          ok: r.stillMissing === 0,
          message:
            `${r.recovered} fichier(s) restauré(s)` +
            (r.stillMissing
              ? ` · ${r.stillMissing} introuvable(s) : cliquez sur Nettoyer et demandez aux clients de les renvoyer.`
              : ' · tout est en place ✓'),
        });
        this.load();
      },
      error: (e) => {
        this.recovering.set(false);
        this.result.set({ ok: false, message: apiError(e, 'Récupération impossible') });
      },
    });
  }
}
