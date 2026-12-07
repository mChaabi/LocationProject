import { bootstrapApplication } from '@angular/platform-browser';
import { HttpErrorResponse } from '@angular/common/http';
import { config } from 'rxjs';
import { appConfig } from './app/app.config';
import { App } from './app/app';

config.onUnhandledError = err => { if (!(err instanceof HttpErrorResponse)) console.error(err); };

bootstrapApplication(App, appConfig).catch(err => console.error(err));
