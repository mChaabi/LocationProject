import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, tap, throwError, timeout, TimeoutError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth-service';
import { ToastService } from '../services/toast-service';
import { ServerStatus } from './server-status';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const toApi = req.url.startsWith(environment.apiUrl);
  const isAuthCall = /\/auth\/(login|refresh|logout)$/.test(req.url);
  const withToken = (r: HttpRequest<unknown>) =>
    toApi && !isAuthCall && auth.accessToken ? r.clone({ setHeaders: { Authorization: `Bearer ${auth.accessToken}` } }) : r;

  return next(withToken(req)).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || !toApi || isAuthCall) return throwError(() => err);
      return auth.refresh().pipe(
        switchMap(() => next(withToken(req))),                          // one silent retry
        catchError(e => { auth.expire(); return throwError(() => e); })
      );
    })
  );
};


export const timeoutInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    timeout({ first: 15_000 }),                       // uploads: only the start is limited
    catchError(e => e instanceof TimeoutError
      ? throwError(() => new HttpErrorResponse({ url: req.url, status: 0, statusText: 'Timeout' }))
      : throwError(() => e))
  );

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  const server = inject(ServerStatus);
  return next(req).pipe(
    tap(e => { if (e instanceof HttpResponse) server.markUp(); }),
    catchError((err: HttpErrorResponse) => {
      if (err.status === 0) server.markDown();               // one banner instead of one toast per request
      else if (err.status === 403) toast.show('Accès refusé.', 'error', 'forbidden');
      else if (err.status === 429) toast.show(typeof err.error === 'string' ? err.error : 'Trop de tentatives.', 'warn', 'rate');
      else if (err.status >= 500) toast.show('Erreur du serveur. Réessayez dans un instant.', 'error', 'server');
      return throwError(() => err);
    })
  );
};