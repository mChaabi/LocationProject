import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Car } from '../../models/car';
import { CarService } from '../../services/car-service';
import { MediaService } from '../../services/media-service';
import { OptionService } from '../../services/option';
import { CarInfoComponent } from '../car-info/car-info';


@Component({
  selector: 'app-car-detail', standalone: true, imports: [RouterLink, CarInfoComponent],
  templateUrl: './car-detail.html', styleUrl: './car-detail.css'
})
export class CarDetailComponent implements OnInit {
  private carService = inject(CarService);
  private optService = inject(OptionService);
  private media = inject(MediaService);
  private route = inject(ActivatedRoute);
  private id = this.route.snapshot.paramMap.get('id')!;
  private q = this.route.snapshot.queryParamMap;

  /** Starts the reservation journey; dates chosen on the home page are carried over */
  query = { carId: this.id, debut: this.q.get('debut'), fin: this.q.get('fin') };
  options = this.optService.options;
  car = signal<Car | null>(null);
  state = signal<'loading' | 'ready' | 'notfound' | 'error'>('loading');
  photos = signal<string[]>([]);
  active = signal(0);

  ngOnInit() {
    this.load();
    this.optService.load();
    this.media.list('CAR', this.id).subscribe({
      next: l => this.photos.set(l.filter(m => m.kind === 'PHOTO').map(m => this.media.url(m.id))),
      error: () => this.photos.set([])
    });
  }

  load() {
    this.state.set('loading');
    this.carService.getOne(this.id).subscribe({
      next: c => { this.car.set(c); this.state.set('ready'); },
      error: e => this.state.set(e.status === 404 ? 'notfound' : 'error')
    });
  }
}