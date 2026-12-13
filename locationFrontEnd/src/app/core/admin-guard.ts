import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { isBackOffice } from '../shared/perm';

export const authGuard: CanActivateFn = (_r, state) =>
  inject(AuthService).currentUser() ? true : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });


export const adminGuard: CanActivateFn = (_r, state) => {
  const auth = inject(AuthService), router = inject(Router);
  if (!auth.currentUser()) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  return isBackOffice(auth.currentUser()) ? true : router.createUrlTree(['/home']);
};
