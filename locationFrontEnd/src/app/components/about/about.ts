import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AgencyService } from '../../services/agency-service';
import { CarService } from '../../services/car-service';
import { CineDirective, CountDirective } from '../../shared/cinematic';
import { num } from '../../shared/format';
import { whatsappLink } from '../../shared/whatsapp';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, CineDirective, CountDirective],
  templateUrl: './about.html',
  styleUrl: './about.css'
})
export class AboutComponent implements OnInit {
  private carSvc = inject(CarService);
  private agencySvc = inject(AgencyService);
  fmt = num;
  agency = this.agencySvc.agency;
  name = computed(() => this.agency()?.name || 'AutoDrive');
  withPhoto = computed(() => this.carSvc.cars().filter(c => !!c.imageUrL).slice(0, 3));
  stats = computed(() => {
    const l = this.carSvc.cars();
    return [
      { label: 'Voitures en flotte', value: l.length },
      { label: 'Marques', value: new Set(l.map(c => c.marque)).size },
      { label: 'Disponibles maintenant', value: l.filter(c => c.disponible).length }
    ];
  });
  wa = computed(() => {
    const a = this.agency();
    return a?.phone ? whatsappLink(a.phone, a.countryCode ?? '', 'Bonjour, j’ai une question sur vos voitures.') : null;
  });

  ngOnInit() {
    this.agencySvc.load();
    if (!this.carSvc.cars().length) this.carSvc.getAllCars();
  }
}