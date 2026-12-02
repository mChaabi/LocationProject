import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TokenStore {
  private key = 'autodrive.refresh';
  async get(): Promise<string | null> { try { return localStorage.getItem(this.key); } catch { return null; } }
  async set(v: string): Promise<void> { try { localStorage.setItem(this.key, v); } catch { /* ignore */ } }
  async clear(): Promise<void> { try { localStorage.removeItem(this.key); } catch { /* ignore */ } }
}