import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor, errorInterceptor, timeoutInterceptor } from './core/http';
import { AuthService } from './services/auth-service';
import { initNative } from './core/native';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' }),withViewTransitions()),
    provideAppInitializer(() => { void initNative(); }),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor, timeoutInterceptor])),
    provideAppInitializer(() => inject(AuthService).restore())
  ]
};