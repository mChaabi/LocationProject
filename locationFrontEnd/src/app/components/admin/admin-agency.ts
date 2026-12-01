import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AgencyService, BrandKind } from '../../services/agency-service';
import { saveBlob } from '../../shared/download';
import { SystemHealthComponent } from '../../shared/system-health';

@Component({
  selector: 'app-admin-agency', standalone: true, imports: [ReactiveFormsModule, SystemHealthComponent],
  template: `
  <app-system-health />
    <div class="bar"><h2>Mon agence</h2>
      <button class="soft" (click)="preview()">📄 Aperçu du contrat (PDF)</button></div>

    <section class="setup">
      <svg viewBox="0 0 80 80" class="ring">
        <circle cx="40" cy="40" r="34" class="bg"/>
        <circle cx="40" cy="40" r="34" class="fg" [attr.stroke-dashoffset]="213.6 * (1 - progress() / 100)"/>
        <text x="40" y="46" text-anchor="middle">{{ progress() }}%</text>
      </svg>
      <div class="grow"><h3>Préparons votre agence</h3>
        <ul>@for (c of checklist(); track c.label; let i = $index) {
          <li [class.ok]="c.ok" [style.--i]="i"><span>{{ c.ok ? '✓' : '○' }}</span>{{ c.label }}</li>
        }</ul></div>
    </section>

    <div class="assets">
      @for (a of assets; track a.kind; let i = $index) {
        <div class="asset" [style.--i]="i">
          <span class="ico">{{ a.icon }}</span>
          <div class="grow"><b>{{ a.title }}</b><small>{{ a.hint }}</small></div>
          <span class="st" [class]="'st ' + (has(a.kind) ? 'VERIFIED' : 'PENDING')">{{ has(a.kind) ? 'Enregistré' : 'À ajouter' }}</span>
          <input #f type="file" hidden accept="image/png,image/jpeg,image/webp" (change)="pick(a.kind, f)">
          <button type="button" class="soft" [disabled]="busy() === a.kind" (click)="f.click()">{{ busy() === a.kind ? '…' : has(a.kind) ? 'Remplacer' : 'Ajouter' }}</button>
          @if (has(a.kind)) { <button type="button" class="soft red" (click)="remove(a.kind)">🗑️</button> }
        </div>
      }
    </div>
    @if (error()) { <p class="err">{{ error() }}</p> }

    <form class="panel form" [formGroup]="form" (ngSubmit)="save()">
      <h3>Informations et contrat</h3>
      <input formControlName="name" placeholder="Nom de l'agence">
      <input formControlName="address" placeholder="Adresse">
      <div class="two"><input formControlName="phone" placeholder="Téléphone"><input formControlName="email" placeholder="E-mail"></div>
      <textarea formControlName="legalInfo" rows="2" placeholder="Informations légales (n° d'enregistrement, assurance…)"></textarea>
      <div class="two">
        <label>Indicatif pays (WhatsApp)<input formControlName="countryCode" placeholder="33"></label>
        <label>Dépôt de garantie (€)<input type="number" formControlName="deposit"></label>
      </div>
      <label>Conditions générales (une clause par ligne, <code>{{ '{' }}caution{{ '}' }}</code> = montant du dépôt)
        <textarea formControlName="terms" rows="9"></textarea></label>
      <div class="acts">
        <button class="btn" [disabled]="form.invalid">{{ saved() ? '✓ Enregistré' : 'Enregistrer' }}</button>
        <button type="button" class="soft" (click)="restoreTerms()">Restaurer le modèle de conditions</button>
      </div>
      <p class="note">Le modèle de conditions est générique : faites-le relire par un juriste de votre pays.</p>
    </form>`,
  styles: [`
    .setup { display:flex; align-items:center; gap:24px; padding:24px; margin-bottom:20px; color:#fff; border-radius:var(--radius);
      background:linear-gradient(135deg,#0b1220,#312e81); box-shadow:0 24px 50px rgba(49,46,129,.3); animation:fadeUp .6s var(--ease) backwards; }
    .ring { width:92px; height:92px; transform:rotate(-90deg); flex:none; } .ring text { transform:rotate(90deg); transform-origin:40px 40px; fill:#fff; font:800 15px 'Inter'; }
    .ring circle { fill:none; stroke-width:7; } .ring .bg { stroke:rgba(255,255,255,.15); }
    .ring .fg { stroke:#a5b4fc; stroke-linecap:round; stroke-dasharray:213.6; transition:stroke-dashoffset 1s var(--ease); }
    .setup h3 { margin-bottom:8px; } .setup ul { list-style:none; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:8px; }
    .setup li { display:flex; gap:6px; padding:6px 12px; border-radius:99px; background:rgba(255,255,255,.1); font-size:.8rem; opacity:.75; animation:fadeUp .5s var(--ease) backwards; animation-delay:calc(var(--i) * 80ms); }
    .setup li.ok { opacity:1; background:rgba(16,185,129,.3); } .setup li span { font-weight:700; }
    .assets { display:grid; gap:12px; margin-bottom:20px; }
    .asset { display:flex; align-items:center; gap:14px; padding:14px 18px; background:var(--card); border:1px solid var(--line); border-radius:16px; animation:fadeUp .5s var(--ease) backwards; animation-delay:calc(var(--i) * 90ms); transition:box-shadow .3s; }
    .asset:hover { box-shadow:var(--shadow); } .asset small { display:block; color:var(--muted); }
    .ico { width:44px; height:44px; display:grid; place-items:center; border-radius:14px; background:#eef2ff; font-size:1.3rem; }
    .grow { flex:1; min-width:0; } .red:hover { background:#fee2e2; }
    .form { display:grid; gap:12px; } .two { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
    .form input, .form textarea { width:100%; padding:13px; border:2px solid var(--line); border-radius:12px; font:inherit; transition:border .3s; }
    .form input:focus, .form textarea:focus { border-color:var(--primary); outline:0; }
    .form label { display:grid; gap:6px; font:600 .8rem 'Inter'; color:var(--muted); } .acts { display:flex; gap:10px; flex-wrap:wrap; }
    .note { color:var(--muted); font-size:.8rem; margin:0; } .err { color:var(--danger); font-size:.85rem; }
    @media (max-width:700px) { .two { grid-template-columns:1fr; } .setup { flex-direction:column; text-align:center; } }
  `]
})
export class AdminAgencyComponent implements OnInit {
  private svc = inject(AgencyService);
  agency = this.svc.agency;
  saved = signal(false);
  error = signal('');
  busy = signal<BrandKind | null>(null);
  private filled = false;

  form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.required], address: '', phone: '', email: '', legalInfo: '',
    countryCode: ['33', Validators.pattern(/^\d{1,4}$/)], deposit: [0, Validators.min(0)], terms: ''
  });

  assets: { kind: BrandKind; title: string; icon: string; hint: string }[] = [
    { kind: 'LOGO', title: 'Logo de l’agence', icon: '🖼️', hint: 'PNG ou JPG, affiché en tête du contrat' },
    { kind: 'STAMP', title: 'Tampon', icon: '🔖', hint: 'PNG à fond transparent conseillé' },
    { kind: 'SIGNATURE', title: 'Signature du responsable', icon: '✍️', hint: 'PNG à fond transparent conseillé' }
  ];

  checklist = computed(() => {
    const a = this.agency();
    if (!a) return [];
    return [
      { label: 'Informations de l’agence', ok: !!(a.name && a.address && a.phone) },
      { label: 'Logo', ok: a.hasLogo }, { label: 'Tampon', ok: a.hasStamp },
      { label: 'Signature', ok: a.hasSignature }, { label: 'Conditions du contrat', ok: !!a.terms?.trim() }
    ];
  });
  progress = computed(() => { const c = this.checklist(); return c.length ? Math.round(100 * c.filter(i => i.ok).length / c.length) : 0; });

  constructor() {
    effect(() => {                     // fill the form once, never overwrite unsaved edits later
      const a = this.agency();
      if (a && !this.filled) { this.filled = true; this.form.patchValue(a); }
    });
  }
  ngOnInit() { this.svc.load(); }

  has(k: BrandKind) { const a = this.agency(); return !!a && (k === 'LOGO' ? a.hasLogo : k === 'STAMP' ? a.hasStamp : a.hasSignature); }

  pick(kind: BrandKind, input: HTMLInputElement) {
    const f = input.files?.[0]; input.value = '';
    if (!f) return;
    this.busy.set(kind); this.error.set('');
    this.svc.upload(kind, f).subscribe({
      next: () => this.busy.set(null),
      error: e => { this.busy.set(null); this.error.set(typeof e.error === 'string' ? e.error : 'Envoi impossible'); }
    });
  }
  remove(kind: BrandKind) { if (confirm('Supprimer ce fichier ?')) this.svc.remove(kind).subscribe(); }

  save() { this.svc.save(this.form.getRawValue()).subscribe(() => { this.saved.set(true); setTimeout(() => this.saved.set(false), 2200); }); }
  restoreTerms() { this.svc.defaultTerms().subscribe(t => this.form.patchValue({ terms: t })); }
  preview() { this.svc.samplePdf().subscribe(b => saveBlob(b, 'apercu-contrat.pdf')); }
}