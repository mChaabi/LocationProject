import { Component, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { apiError } from './api-error';
import { whatsappLink } from './whatsapp';

@Component({
  selector: 'app-contract-send', standalone: true,
  template: `
    <section class="box">
      <header><span class="ico">📄</span><div><b>Envoyer le contrat signé</b><small>{{ signed() === false ? 'Le contrat n’est pas encore signé.' : 'Par e-mail (PDF joint) ou par WhatsApp (lien).' }}</small></div></header>

      <div class="phone">
        <span>📱</span>
        @if (editing()) { <input [value]="phone()" (input)="phone.set($any($event.target).value)" (blur)="editing.set(false)" (keyup.enter)="editing.set(false)" placeholder="06 12 34 56 78" autofocus> }
        @else { <b>{{ shown() || 'Numéro manquant' }}</b><button type="button" (click)="editing.set(true)">✏️ Modifier</button> }
      </div>

      <div class="btns">
        <button type="button" class="mail" [disabled]="signed() === false || mail() === 'sending'" (click)="sendMail()">
          {{ mail() === 'sending' ? 'Envoi…' : mail() === 'sent' ? '✓ E-mail envoyé' : '✉️ Envoyer par e-mail' }}
        </button>
        @if (href(); as h) { <a class="wa" [href]="h" target="_blank" rel="noopener">💬 Envoyer par WhatsApp</a> }
        @else { <span class="wa off" [title]="why()">💬 WhatsApp indisponible</span> }
      </div>
      @if (err()) { <p class="err">{{ err() }}</p> } @else if (!href()) { <p class="hint">{{ why() }}</p> }
    </section>`,
  styles: [`
    .box { display:grid; gap:14px; padding:20px; margin-bottom:18px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow); animation:fadeUp .6s var(--ease) backwards; }
    header { display:flex; align-items:center; gap:12px; } header small { display:block; color:var(--muted); } .ico { width:42px; height:42px; display:grid; place-items:center; border-radius:14px; background:#eef2ff; font-size:1.3rem; }
    .phone { display:flex; align-items:center; gap:10px; padding:10px 14px; border-radius:14px; background:#f8fafc; } .phone b { flex:1; } .phone input { flex:1; padding:8px; border:2px solid var(--primary); border-radius:10px; font:500 16px 'Inter'; outline:0; }
    .phone button { border:0; background:none; cursor:pointer; color:var(--primary); font:600 .8rem 'Inter'; }
    .btns { display:grid; grid-template-columns:1fr 1fr; gap:12px; } .btns > * { padding:14px; border-radius:14px; text-align:center; font:700 .9rem 'Inter'; text-decoration:none; transition:transform .3s var(--ease), box-shadow .3s; }
    .mail { border:0; cursor:pointer; color:#fff; background:linear-gradient(135deg,#4f46e5,#7c3aed); } .wa { color:#fff; background:linear-gradient(135deg,#25d366,#128c7e); } .wa.off { background:#e2e8f0; color:#64748b; cursor:not-allowed; }
    .btns > *:hover:not(:disabled):not(.off) { transform:translateY(-3px); box-shadow:0 14px 28px rgba(79,70,229,.25); } .mail:disabled { opacity:.55; cursor:not-allowed; }
    .hint, .err { margin:0; font-size:.82rem; color:var(--muted); } .err { color:var(--danger); } @media (max-width:560px) { .btns { grid-template-columns:1fr; } }
  `]
})
export class ContractSendComponent implements OnInit {
  reservation = input.required<any>();
  client = input<any>(null);
  agency = input<any>(null);
  private http = inject(HttpClient);
  private api = environment.apiUrl + '/contracts/reservation';

  signed = signal<boolean | null>(null);
  link = signal<string | null>(null);
  phone = signal('');
  editing = signal(false);
  mail = signal<'idle' | 'sending' | 'sent'>('idle');
  err = signal('');

  constructor() { effect(() => this.phone.set(this.client()?.telephone ?? '')); }

  ngOnInit() {
    const id = this.reservation().id;
    this.http.get<any>(`${this.api}/${id}`).subscribe({ next: v => this.signed.set(!!v.signed), error: () => this.signed.set(false) });
    this.http.get<any>(`${this.api}/${id}/share-link`).subscribe({                       // change to .post if your endpoint is a POST
      next: r => this.link.set(typeof r === 'string' ? r : (r?.url ?? r?.link ?? null)), error: () => this.link.set(null)
    });
  }

  href = computed(() => {
    const r = this.reservation(), c = this.client(), link = this.link();
    if (!link || !this.phone().trim() || this.signed() === false) return null;
    const text = `Bonjour ${c?.prenom ?? ''} 👋\n\nVoici votre contrat de location ${this.agency()?.name ?? 'AutoDrive'} (réf. R${r.id}) :\n🚗 ${r.carName}\n📅 Du ${r.dateDebut} au ${r.dateFin}\n\n📥 Touchez le lien pour télécharger votre contrat (PDF) :\n${link}\n\nBonne route !`;
    return whatsappLink(this.phone(), this.agency()?.countryCode ?? '', text);
  });
  shown = computed(() => { const m = this.href()?.match(/wa\.me\/(\d+)/); return m ? '+' + m[1] : this.phone(); });
  why = computed(() =>
    this.signed() === false ? 'Faites d’abord signer le contrat.' : !this.phone().trim() ? 'Ajoutez le numéro du client.'
    : !this.link() ? 'Lien du contrat indisponible.' : 'Numéro invalide : vérifiez l’indicatif dans Agence (Maroc : +212).');

  sendMail() {
    this.mail.set('sending'); this.err.set('');
    this.http.post(`${this.api}/${this.reservation().id}/send-email`, null).subscribe({
      next: () => { this.mail.set('sent'); setTimeout(() => this.mail.set('idle'), 3000); },
      error: e => { this.mail.set('idle'); this.err.set(apiError(e, 'Envoi impossible')); }
    });
  }
}