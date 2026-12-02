import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { SignaturePadComponent } from '../signature-pad';
import { ContractService } from '../../services/contract-service';
import { AgencyService } from '../../services/agency-service';
import { ContractView } from '../../models/contract';
import { whatsappLink } from '../whatsapp';
import { saveBlob } from '../download';
import { apiError } from '../api-error';

@Component({
  selector: 'app-contract-sign',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, SignaturePadComponent],
  templateUrl: './contract-sign.html',
  styleUrl: './contract-sign.css',
})
export class ContractSignComponent implements OnInit {
  private contracts = inject(ContractService);
  private agencySvc = inject(AgencyService);

  reservationId = input.required<number>();
  userId = input.required<string>();
  shareable = input(false); // admin: show WhatsApp / e-mail buttons
  signed = output<void>();

  logo = this.agencySvc.logoUrl;
  view = signal<ContractView | null>(null);
  failed = signal('');
  pct = signal(0);
  accepted = signal(false);
  hasSig = signal(false);
  sending = signal(false);
  error = signal('');
  shareUrl = signal<string | null>(null);

  pad = viewChild(SignaturePadComponent);
  box = viewChild<ElementRef<HTMLElement>>('box');

  maxBirth = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().slice(0, 10);
  })();
  form = inject(FormBuilder).nonNullable.group({
    address: ['', [Validators.required, Validators.minLength(6)]],
    licenseNumber: ['', [Validators.required, Validators.minLength(4)]],
    birthDate: ['', Validators.required],
  });

  readDone = computed(() => this.pct() >= 98 || !!this.view()?.signed);

  waHref = computed(() => {
    const v = this.view(),
      url = this.shareUrl();
    if (!v || !url) return null;
    const text = `Bonjour ${v.client.name.split(' ')[0]}, voici votre contrat de location ${
      v.number
    } (${v.agency.name}) : ${url}`;
    return whatsappLink(v.client.phone ?? '', this.agencySvc.agency()?.countryCode ?? '', text);
  });
  mailHref = computed(() => {
    const v = this.view(),
      url = this.shareUrl();
    if (!v || !url) return null;
    const body = `Bonjour ${v.client.name},\n\nVoici votre contrat de location signé : ${url}\n\n${v.agency.name}`;
    return `mailto:${v.client.email ?? ''}?subject=${encodeURIComponent(
      'Votre contrat ' + v.number
    )}&body=${encodeURIComponent(body)}`;
  });

  ngOnInit() {
    this.agencySvc.load();
    this.contracts.view(this.reservationId()).subscribe({
      next: (v) => {
        this.view.set(v);
        if (v.signed) this.loadShare();
        setTimeout(() => this.measure(), 120);
      },
      error: () => this.failed.set('Contrat introuvable.'),
    });
  }

  measure() {
    const el = this.box()?.nativeElement;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    this.pct.set(max <= 4 ? 100 : Math.min(100, Math.round((100 * el.scrollTop) / max)));
  }

  async sign() {
    const blob = await this.pad()?.toBlob();
    if (!blob) {
      this.error.set('Veuillez signer dans le cadre.');
      return;
    }
    this.sending.set(true);
    this.error.set('');
    this.contracts.sign(this.reservationId(), this.userId(), blob).subscribe({
      next: (v) => {
        this.view.set(v);
        this.sending.set(false);
        this.loadShare();
        this.signed.emit();
      },
      error: (e) => {
        this.sending.set(false);
        this.error.set(apiError(e, 'Signature impossible'));
      },
    });
  }
  download(v: ContractView) {
    this.contracts
      .pdf(this.reservationId())
      .subscribe((b) => saveBlob(b, `contrat-${v.number}.pdf`));
  }

  private loadShare() {
    if (this.shareable())
      this.contracts.shareLink(this.reservationId()).subscribe((r) => this.shareUrl.set(r.url));
  }
}
