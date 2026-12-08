import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Car } from '../../models/car';
import { CarService } from '../../services/car-service';
import { MediaService } from '../../services/media-service';
import { CarInfoComponent } from '../car-info/car-info';
import { CineDirective, ParallaxDirective } from '../../shared/cinematic';
import { RangeCalendarComponent } from '../../shared/range-calendar';

@Component({
  selector: 'app-car-detail',
  standalone: true,
  imports: [RouterLink, CarInfoComponent, RangeCalendarComponent, CineDirective, ParallaxDirective],
  templateUrl: './car-detail.html',
  styleUrl: './car-detail.css'
})
export class CarDetailComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cars = inject(CarService);
  private media = inject(MediaService);
  readonly id = this.route.snapshot.paramMap.get('id') ?? this.route.snapshot.queryParamMap.get('carId') ?? '';

  state = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');
  car = signal<Car | null>(null);
  photos = signal<string[]>([]);
  idx = signal(0);
  zoom = signal(false);
  start = signal('');
  end = signal('');
  nights = computed(() =>
    this.start() && this.end()
      ? Math.round((+new Date(this.end()) - +new Date(this.start())) / 864e5)
      : 0
  );
  total = computed(() => {
    const c = this.car();
    return c && this.nights() ? Math.round(c.prixJournalier * this.nights() * 100) / 100 : null;
  });
  private touchX = 0;

  constructor() {
    this.cars.getOne(this.id).subscribe({
      next: c => {
        this.car.set(c);
        this.state.set('ready');
        this.loadPhotos(c);
      },
      error: e => this.state.set(e.status === 404 ? 'missing' : 'error')
    });
  }

  private loadPhotos(c: Car) {
    const cover = c.imageUrL ? [c.imageUrL] : [];
    this.photos.set(cover);
    this.media.list('CAR', this.id).subscribe({
      next: l => {
        const more = l
          .filter((m: any) => (m.contentType ?? 'image/').startsWith('image/'))
          .map(m => this.media.url(String(m.id)));
        this.photos.set([...new Set([...cover, ...more])]);
      },
      error: () => {}
    });
  }

  prev() {
    const n = this.photos().length;
    this.idx.update(i => (i - 1 + n) % n);
  }

  next() {
    const n = this.photos().length;
    this.idx.update(i => (i + 1) % n);
  }

  swipeStart(e: TouchEvent) {
    this.touchX = e.touches[0].clientX;
  }

  swipeEnd(e: TouchEvent) {
    const dx = e.changedTouches[0].clientX - this.touchX;
    if (Math.abs(dx) < 50) return;
    if (dx < 0) this.next();
    else this.prev();
  }

  @HostListener('document:keydown', ['$event'])
  key(e: KeyboardEvent) {
    if (!this.zoom()) return;
    if (e.key === 'Escape') this.zoom.set(false);
    else if (e.key === 'ArrowRight') this.next();
    else if (e.key === 'ArrowLeft') this.prev();
  }

  book() {
    const q: Record<string, string> = { carId: this.id };
    if (this.start() && this.end()) {
      q['debut'] = this.start();
      q['fin'] = this.end();
    }
    this.router.navigate(['/reservation'], { queryParams: q });
  }
}