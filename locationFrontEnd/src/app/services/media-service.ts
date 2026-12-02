import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MediaItem, Review } from '../models/media';
import { map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MediaService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8080/api/media';

  url(id: string) {
    return `${this.api}/${id}/content`;
  } // public media (car photos)
  blob(id: string) {
    return this.http.get(`${this.api}/${id}/content`, { responseType: 'blob' });
  }
  list(ownerType: string, ownerId: string) {
    return this.http.get<MediaItem[]>(this.api, { params: { ownerType, ownerId } });
  }
  upload(file: File, ownerType: string, ownerId: string, kind: string, tag?: string) {
    const body = new FormData();
    body.append('file', file);
    body.append('ownerType', ownerType);
    body.append('ownerId', ownerId);
    body.append('kind', kind);
    if (tag) body.append('tag', tag);
    return this.http.post<MediaItem>(this.api, body, { reportProgress: true, observe: 'events' });
  }
  review(id: string, value: Review, note?: string) {
    const params: Record<string, string> = { value };
    if (note) params['note'] = note;
    return this.http.put<MediaItem>(`${this.api}/${id}/review`, null, { params });
  }
  remove(id: string) {
    return this.http.delete<void>(`${this.api}/${id}`);
  }

  signedUrl(id: string) {
  return this.http.get<{ token: string }>(`${this.api}/${id}/link`).pipe(map(r => `${this.api}/${id}/content?t=${r.token}`));
}
}
