import { Injectable, signal } from '@angular/core';
import { MediaItem } from '../models/media';

@Injectable({ providedIn: 'root' })
export class ViewerService {
  item = signal<MediaItem | null>(null);
  admin = signal(false);
  private onChange?: (m: MediaItem) => void;

  open(m: MediaItem, opts?: { admin?: boolean; onChange?: (m: MediaItem) => void }) {
    this.item.set(m); this.admin.set(!!opts?.admin); this.onChange = opts?.onChange;
  }
  close() { this.item.set(null); this.onChange = undefined; }
  changed(m: MediaItem) { this.item.set(m); this.onChange?.(m); }
}