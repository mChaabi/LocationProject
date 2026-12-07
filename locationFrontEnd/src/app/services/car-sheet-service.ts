import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { CarAlert, CarSheet, CarSheetFull } from '../models/car-sheet';

@Injectable({ providedIn: 'root' })
export class CarSheetService {
  private http = inject(HttpClient);
  private api = environment.apiUrl;
  publicSheet(id: string) { return this.http.get<CarSheet>(`${this.api}/cars/${id}/sheet`); }
  full(id: string) { return this.http.get<CarSheetFull>(`${this.api}/car-papers/${id}`); }
  save(id: string, body: CarSheetFull) { return this.http.put<CarSheetFull>(`${this.api}/cars/${id}/sheet`, body); }
  alerts() { return this.http.get<CarAlert[]>(`${this.api}/car-papers/alerts`); }
}