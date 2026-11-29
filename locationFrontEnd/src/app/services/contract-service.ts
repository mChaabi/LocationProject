import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ContractView } from '../models/contract';

@Injectable({ providedIn: 'root' })
export class ContractService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8080/api/contracts';

  view(id: number) { return this.http.get<ContractView>(`${this.api}/reservation/${id}`); }
  pdf(id: number) { return this.http.get(`${this.api}/reservation/${id}/pdf`, { responseType: 'blob' }); }
  shareLink(id: number) { return this.http.get<{ url: string }>(`${this.api}/reservation/${id}/share-link`); }
  sign(id: number, userId: string, signature: Blob, f: { address: string; licenseNumber: string; birthDate: string }) {
    const body = new FormData();
    body.append('signature', signature, 'signature.png');
    body.append('userId', userId);
    body.append('address', f.address);
    body.append('licenseNumber', f.licenseNumber);
    body.append('birthDate', f.birthDate);
    body.append('accepted', 'true');
    return this.http.post<ContractView>(`${this.api}/reservation/${id}/sign`, body);
  }
}