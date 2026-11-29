import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Inspection, InspectionOverview, InspectionType, PublicInspection } from '../models/inspection';

@Injectable({ providedIn: 'root' })
export class InspectionService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8080/api/inspections';

  overview(resId: number) { return this.http.get<InspectionOverview>(`${this.api}/reservation/${resId}`); }
  save(resId: number, type: InspectionType, body: object) { return this.http.put<Inspection>(`${this.api}/reservation/${resId}/${type}`, body); }
  finalize(resId: number, type: InspectionType) { return this.http.post<Inspection>(`${this.api}/reservation/${resId}/${type}/finalize`, null); }

  publicView(token: string) { return this.http.get<PublicInspection>(`${this.api}/public/${token}`); }
  mediaUrl(token: string, mediaId: string) { return `${this.api}/public/${token}/media/${mediaId}`; }
  acknowledge(token: string) { return this.http.post<Inspection>(`${this.api}/public/${token}/acknowledge`, null); }
}