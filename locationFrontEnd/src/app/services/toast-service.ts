import { Injectable, signal } from '@angular/core';

export type ToastKind = 'info' | 'success' | 'warn' | 'error';
export interface Toast { id: number; text: string; kind: ToastKind; leaving?: boolean; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  toasts = signal<Toast[]>([]);
  private seq = 0;
  private recent = new Map<string, number>();

  show(text: string, kind: ToastKind = 'info', dedupeKey?: string, ms = 4500) {
    if (dedupeKey) { if (Date.now() - (this.recent.get(dedupeKey) ?? 0) < 4000) return; this.recent.set(dedupeKey, Date.now()); }
    const id = ++this.seq;
    this.toasts.update(l => [...l, { id, text, kind }]);
    setTimeout(() => this.dismiss(id), ms);
  }
  dismiss(id: number) {
    this.toasts.update(l => l.map(t => t.id === id ? { ...t, leaving: true } : t));
    setTimeout(() => this.toasts.update(l => l.filter(t => t.id !== id)), 260);
  }
}