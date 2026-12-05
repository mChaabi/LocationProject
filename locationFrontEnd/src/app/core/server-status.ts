import { Injectable, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { timeout } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ServerStatus {
  private http = new HttpClient(inject(HttpBackend)); // bypasses the interceptors: no loop
  private router = inject(Router);
  private timer?: ReturnType<typeof setInterval>;

  state = signal<'up' | 'down' | 'back'>('up');
  countdown = signal(0);
  checking = signal(false);

  markDown() {
    if (this.state() !== 'down') {
      this.state.set('down');
      this.schedule(5);
    }
  }

  markUp() {
    if (this.state() !== 'down') return;
    clearInterval(this.timer);
    this.state.set('back');
    const url = this.router.url; // re-open the same page so it reloads its data
    this.router
      .navigateByUrl('/', { skipLocationChange: true })
      .then(() => this.router.navigateByUrl(url));
    setTimeout(() => this.state.set('up'), 2200);
  }

  retry() {
    this.checking.set(true);
    this.http
      .get(environment.apiUrl + '/ping')
      .pipe(timeout(4000))
      .subscribe({
        next: () => {
          this.checking.set(false);
          this.markUp();
        },
        error: () => {
          this.checking.set(false);
          this.schedule(8);
        },
      });
  }

  private schedule(seconds: number) {
    clearInterval(this.timer);
    this.countdown.set(seconds);
    this.timer = setInterval(() => {
      this.countdown.update((n) => n - 1);
      if (this.countdown() <= 0) {
        clearInterval(this.timer);
        this.retry();
      }
    }, 1000);
  }
}
