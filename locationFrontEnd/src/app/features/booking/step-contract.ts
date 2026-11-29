import { Component, inject, output } from '@angular/core';
import { AuthService } from '../../services/auth-service';
import { BookingStore } from './booking-store';
import { ContractSignComponent } from '../../shared/contract-sign/contract-sign';

@Component({
  selector: 'app-step-contract', standalone: true, imports: [ContractSignComponent],
  template: `
    <header class="step-head">
      <span class="kicker">Étape 4</span>
      <h1>Votre <em>contrat</em></h1>
      <p>Lisez les conditions, complétez vos informations de conducteur et signez avec le doigt ou la souris.</p>
    </header>

    @if (store.reservation(); as r) {
      <app-contract-sign [reservationId]="r.id" [userId]="uid" (signed)="store.signed.set(true)" />
    }
    @if (store.signed()) { <div class="cta"><button class="btn" (click)="completed.emit()">Continuer</button></div> }`,
  styles: [`.cta { margin-top:22px; }`]
})
export class StepContractComponent {
  readonly store = inject(BookingStore);
  uid = String(inject(AuthService).currentUser()!.id);
  completed = output<void>();
}