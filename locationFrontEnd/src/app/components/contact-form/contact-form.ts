import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AgencyService } from '../../services/agency-service';
import { AuthService } from '../../services/auth-service';
import { ContactService } from '../../services/contact-service';
import { apiError } from '../../shared/api-error';
import { CineDirective, SplitDirective } from '../../shared/cinematic';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [ReactiveFormsModule, CineDirective, SplitDirective],
  templateUrl: './contact-form.html',
  styleUrl: './contact-form.css'
})
export class ContactComponent {
  private fb = inject(FormBuilder);
  private service = inject(ContactService);
  private auth = inject(AuthService);
  readonly agency = inject(AgencyService);

  subjects = ['Question sur une location', 'Informations tarifs', 'Assistance', 'Autre demande'];
  sending = signal(false);
  sent = signal(false);
  error = signal('');

  form = this.fb.group({
    nomComplet: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    telephone: ['', Validators.pattern(/^\+?[0-9 .-]{8,18}$/)],
    sujet: ['Question sur une location', Validators.required],
    message: ['', [Validators.required, Validators.minLength(10)]]
  });
  f = this.form.controls;

  constructor() {
    this.agency.load();
    const u = this.auth.currentUser();
    if (u) {
      this.form.patchValue({
        nomComplet: `${u.prenom} ${u.nom}`,
        email: u.email,
        telephone: u.telephone ?? ''
      });
    }
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    this.error.set('');
    const v = this.form.getRawValue();
    this.service.sendContact({ ...v, telephone: v.telephone?.trim() || null }).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
      },
      error: e => {
        this.sending.set(false);
        this.error.set(apiError(e, 'Envoi impossible'));
      }
    });
  }

  again() {
    this.form.patchValue({ message: '' });
    this.form.markAsUntouched();
    this.sent.set(false);
  }
}