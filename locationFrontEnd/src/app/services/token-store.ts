import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

@Injectable({ providedIn: 'root' })
export class TokenStore {
  private key = 'autodrive.refresh';

  async get(): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      const { SecureStorage } = await import('@aparajita/capacitor-secure-storage');
      try { return (await SecureStorage.get(this.key)) as string | null; } catch { return null; }
    }
    try { return localStorage.getItem(this.key); } catch { return null; }
  }
  async set(v: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      const { SecureStorage } = await import('@aparajita/capacitor-secure-storage');
      try { await SecureStorage.set(this.key, v); } catch { /* ignore */ }
      return;
    }
    try { localStorage.setItem(this.key, v); } catch { /* ignore */ }
  }
  async clear(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      const { SecureStorage } = await import('@aparajita/capacitor-secure-storage');
      try { await SecureStorage.remove(this.key); } catch { /* ignore */ }
      return;
    }
    try { localStorage.removeItem(this.key); } catch { /* ignore */ }
  }
}