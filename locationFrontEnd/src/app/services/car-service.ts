import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Car } from '../models/car';
import { toAbsolute, toRelative } from '../shared/media-url';

@Injectable({ providedIn: 'root' })
export class CarService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl + '/cars';

  cars = signal<Car[]>([]);
  loaded = signal(false);

  getAllCars() {
    this.http.get<Car[]>(this.apiUrl).subscribe({
      next: d => { this.cars.set(d.map(c => ({ ...c, imageUrL: toAbsolute(c.imageUrL) }))); this.loaded.set(true); },
      error: () => this.loaded.set(true)
    });
  }
  getOne(id: string) {
    return this.http.get<Car>(`${this.apiUrl}/${id}`).pipe(map(c => ({ ...c, imageUrL: toAbsolute(c.imageUrL) })));
  }
  getAvailable(debut: string, fin: string) {
    return this.http.get<Car[]>(`${this.apiUrl}/available`, { params: { debut, fin } })
      .pipe(map(l => l.map(c => ({ ...c, imageUrL: toAbsolute(c.imageUrL) }))));
  }
  create(car: object) { return this.http.post(`${this.apiUrl}/add`, this.clean(car)).pipe(tap(() => this.getAllCars())); }
  update(id: string, car: object) { return this.http.put(`${this.apiUrl}/${id}`, this.clean(car)).pipe(tap(() => this.getAllCars())); }
  remove(id: string) { return this.http.delete(`${this.apiUrl}/delete/${id}`).pipe(tap(() => this.getAllCars())); }

  private clean(c: any) { return { ...c, imageUrL: toRelative(c.imageUrL) }; }

  availability(id: string) {
  return this.http.get<{ booked: { start: string; end: string }[]; insuranceUntil: string | null; today: string }>(`${this.apiUrl}/${id}/availability`);
}
}