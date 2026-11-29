import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';

export type BrandKind = 'LOGO' | 'STAMP' | 'SIGNATURE';
export interface Agency {
  name: string; address: string; phone: string; email: string; legalInfo: string; countryCode: string;
  deposit: number; terms: string; hasLogo: boolean; hasStamp: boolean; hasSignature: boolean;
}

@Injectable({ providedIn: 'root' })
export class AgencyService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8080/api/agency';
  readonly logoUrl = `${this.api}/logo`;
  agency = signal<Agency | null>(null);

  load() { this.http.get<Agency>(this.api).subscribe(a => this.agency.set(a)); }
  save(a: Partial<Agency>) { return this.http.put<Agency>(this.api, a).pipe(tap(x => this.agency.set(x))); }
  upload(kind: BrandKind, file: File) {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<Agency>(`${this.api}/assets/${kind}`, body).pipe(tap(x => this.agency.set(x)));
  }
  remove(kind: BrandKind) { return this.http.delete<Agency>(`${this.api}/assets/${kind}`).pipe(tap(x => this.agency.set(x))); }
  defaultTerms() { return this.http.get(`${this.api}/default-terms`, { responseType: 'text' }); }
  samplePdf() { return this.http.get(`${this.api}/sample-contract.pdf`, { responseType: 'blob' }); }
}