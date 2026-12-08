import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ServerStatus } from '../../core/server-status';
import { CarService } from '../../services/car-service';
import { CineDirective, SplitDirective, TiltDirective } from '../../shared/cinematic';

@Component({
  selector: 'app-car-list',
  standalone: true,
  imports: [RouterLink, TiltDirective, CineDirective, SplitDirective],
  templateUrl: './car-list.html',
  styleUrl: './car-list.css'
})
export class CarListComponent implements OnInit {
  readonly cars = inject(CarService);
  readonly server = inject(ServerStatus);
  q = signal('');
  box = signal<'all' | 'automatique' | 'manuelle'>('all');
  sort = signal('default');
  boxes: { key: 'all' | 'automatique' | 'manuelle'; label: string }[] = [
    { key: 'all', label: 'Toutes' },
    { key: 'automatique', label: 'Automatique' },
    { key: 'manuelle', label: 'Manuelle' }
  ];

  list = computed(() => {
    const q = this.q().trim().toLowerCase();
    const b = this.box();
    const l = this.cars
      .cars()
      .filter(
        c =>
          (b === 'all' || c.typeBoite === b) &&
          (!q || `${c.marque} ${c.modele} ${c.couleur}`.toLowerCase().includes(q))
      );
    const s = this.sort();
    return s === 'price-asc'
      ? [...l].sort((x, y) => x.prixJournalier - y.prixJournalier)
      : s === 'price-desc'
      ? [...l].sort((x, y) => y.prixJournalier - x.prixJournalier)
      : s === 'year'
      ? [...l].sort((x, y) => y.annee - x.annee)
      : l;
  });

  ngOnInit() {
    this.cars.getAllCars();
  }
}