import { Component, computed, input, signal } from '@angular/core';
import { whatsappLink } from './whatsapp';

type Tpl = 'accept' | 'reminder' | 'state' | 'thanks' | 'free';

@Component({
  selector: 'app-whatsapp-bar', standalone: true,
  template: `
    <section class="wa-card">
      <header><span class="logo">💬</span><div><b>WhatsApp</b><small>Écrire au client en un clic</small></div></header>

      <div class="chips">
        @for (t of tpls; track t.key) {
          <button type="button" [class.on]="tpl() === t.key" [disabled]="t.key === 'state' && !stateLink()" (click)="pick(t.key)">{{ t.icon }} {{ t.label }}</button>
        }
      </div>
      @if (!stateLink()) { <p class="tip">📹 « État du véhicule » s’active après l’onglet 📸 État des lieux.</p> }

      <textarea rows="6" [value]="text()" (input)="custom.set($any($event.target).value)" placeholder="Votre message…"></textarea>

      <footer>
        <span class="to">{{ phone() ? '→ ' + phone() : '' }}</span>
        @if (href(); as h) {
          <a class="go" [href]="h" target="_blank" rel="noopener">💬 Ouvrir WhatsApp</a>
        } @else { <span class="why">⚠️ {{ why() }}</span> }
      </footer>
    </section>`,
  styles: [`
    .wa-card { padding:20px; margin-bottom:18px; background:var(--card); border:1px solid #bbf7d0; border-radius:var(--radius); box-shadow:var(--shadow); animation:fadeUp .6s var(--ease) backwards; }
    header { display:flex; align-items:center; gap:12px; margin-bottom:14px; } header small { display:block; color:var(--muted); }
    .logo { width:42px; height:42px; display:grid; place-items:center; border-radius:14px; font-size:1.3rem; background:linear-gradient(135deg,#25d366,#128c7e); animation:bob 3s ease-in-out infinite; }
    .chips { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
    .chips button { padding:8px 14px; border:1.5px solid var(--line); border-radius:99px; background:#fff; cursor:pointer; font:600 .8rem 'Inter'; transition:all .3s var(--ease); }
    .chips button:hover:not(:disabled) { transform:translateY(-2px); border-color:#86efac; background:#f0fdf4; }
    .chips button.on { background:#16a34a; border-color:#16a34a; color:#fff; box-shadow:0 8px 18px rgba(22,163,74,.3); }
    .chips button:disabled { opacity:.45; cursor:not-allowed; } .tip { margin:0 0 12px; color:var(--muted); font-size:.8rem; }
    textarea { width:100%; padding:14px; border:2px solid var(--line); border-radius:14px; font:500 16px/1.5 'Inter'; resize:vertical; transition:border-color .3s, box-shadow .3s; }
    textarea:focus { border-color:#25d366; box-shadow:0 0 0 5px rgba(37,211,102,.14); outline:0; }
    footer { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-top:12px; }
    .to { color:var(--muted); font-size:.85rem; font-weight:600; } .why { color:#b45309; font-size:.85rem; font-weight:600; }
    .go { display:inline-flex; align-items:center; gap:8px; padding:13px 24px; border-radius:14px; color:#fff; text-decoration:none; font:700 .92rem 'Inter';
      background:linear-gradient(135deg,#25d366,#128c7e); animation:pulse 2.4s ease-out infinite; transition:transform .3s var(--ease); }
    .go:hover { transform:translateY(-3px) scale(1.02); } .go:active { transform:scale(.97); }
    @keyframes pulse { 0% { box-shadow:0 0 0 0 rgba(37,211,102,.5), 0 10px 24px rgba(18,140,126,.35); } 70%, 100% { box-shadow:0 0 0 14px rgba(37,211,102,0), 0 10px 24px rgba(18,140,126,.35); } }
    @keyframes bob { 50% { transform:translateY(-3px) rotate(-6deg); } }
    @media (max-width:640px) { footer { flex-direction:column; align-items:stretch; } .go { justify-content:center; } }
  `]
})
export class WhatsappBarComponent {
  reservation = input.required<any>();
  client = input<any>(null);
  agency = input<any>(null);
  stateLink = input<string | null>(null);

  tpl = signal<Tpl>('accept');
  custom = signal<string | null>(null);                 // text edited by hand
  tpls: { key: Tpl; icon: string; label: string }[] = [
    { key: 'accept', icon: '✅', label: 'Acceptation' }, { key: 'reminder', icon: '⏰', label: 'Rappel' },
    { key: 'state', icon: '📹', label: 'État du véhicule' }, { key: 'thanks', icon: '🙏', label: 'Remerciement' }, { key: 'free', icon: '✍️', label: 'Libre' }
  ];

  private base = computed(() => {
    const r = this.reservation(), c = this.client(), a = this.agency();
    const hi = `Bonjour ${c?.prenom ?? ''} 👋`, sign = a?.name ?? 'AutoDrive';
    switch (this.tpl()) {
      case 'accept': return `${hi}\n\nVotre réservation n°${r.id} est *acceptée* ✅\n🚗 ${r.carName}\n📅 Du ${r.dateDebut} au ${r.dateFin}\n💶 Total : ${r.prixTotal} €\n\nMerci de vous présenter avec votre permis et votre pièce d’identité.\n${sign}`;
      case 'reminder': return `${hi}\n\n⏰ Petit rappel : votre location de *${r.carName}* commence le ${r.dateDebut}.\nPensez à apporter votre permis et votre pièce d’identité.\n\nÀ bientôt !\n${sign}`;
      case 'state': return `${hi}\n\n📹 Voici l’état de votre véhicule avant la location (photos, vidéo, kilométrage, carburant) :\n👉 ${this.stateLink()}\n\nMerci de le consulter et de confirmer.\n${sign}`;
      case 'thanks': return `${hi}\n\nMerci d’avoir choisi ${sign} pour votre location de ${r.carName} 🙏\nÀ très bientôt sur la route !`;
      default: return '';
    }
  });
  text = computed(() => this.custom() ?? this.base());

  href = computed(() => {
    const c = this.client();
    return c?.telephone && this.text().trim() ? whatsappLink(c.telephone, this.agency()?.countryCode ?? '', this.text()) : null;
  });
  phone = computed(() => { const m = this.href()?.match(/wa\.me\/(\d+)/); return m ? '+' + m[1] : ''; });
  why = computed(() => {
    if (!this.client()) return 'Chargement du client…';
    if (!this.client().telephone) return 'Ce client n’a pas de numéro de téléphone.';
    if (!this.text().trim()) return 'Écrivez un message.';
    return 'Numéro invalide : vérifiez l’indicatif pays dans Agence (Maroc : +212).';
  });

  pick(t: Tpl) { this.tpl.set(t); this.custom.set(null); }
}