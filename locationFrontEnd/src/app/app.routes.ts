import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home';
import { AboutComponent } from './components/about/about';
import { ContactComponent } from './components/contact-form/contact-form';
import { CarListComponent } from './components/car-list/car-list';
import { RegisterComponent } from './components/register/register';
import { CarDetailComponent } from './components/car-detail/car-detail';
import { LoginComponent } from './components/login/login';
import { AdminComponent } from './components/admin/admin';
import { adminGuard, authGuard } from './core/admin-guard';
import { MyReservationsComponent } from './components/my-reservations/my-reservations';
import { MyDocumentsComponent } from './components/my-documents/my-documents';
import { AccountComponent } from './components/account/account';
import { environment } from '../environments/environment.production';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' }, // Redirection par défaut vers l'accueil
  { path: 'home', component: HomeComponent },
  { path: 'cars', component: CarListComponent },
  { path: 'about', component: AboutComponent },
  { path: 'contact', component: ContactComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'login', component: LoginComponent },
  { path: 'admin', component: AdminComponent, canActivate: [adminGuard] },
  { path: 'mes-reservations', component: MyReservationsComponent, canActivate: [authGuard] },
  { path: 'reservations', redirectTo: 'mes-reservations' },
  {
    path: 'reservation/:carId',
    loadComponent: () =>
      import('./features/booking/booking-shell/booking-shell').then((m) => m.BookingShellComponent),
  },
  {
    path: 'reservation',
    loadComponent: () =>
      import('./features/booking/booking-shell/booking-shell').then((m) => m.BookingShellComponent),
  },
  {
    path: 'etat-du-vehicule/:token',
    loadComponent: () =>
      import('./features/vehicle-state/vehicle-state/vehicle-state').then(
        (m) => m.VehicleStateComponent,
      ),
  },
  { path: 'cars', component: CarListComponent },
  { path: 'cars/:id', component: CarDetailComponent },
  { path: 'mes-documents', component: MyDocumentsComponent, canActivate: [authGuard] },
  { path: 'mon-compte', component: AccountComponent, canActivate: [authGuard] },
  { path: 'test-mobile', canActivate: [() => !environment.production],
  loadComponent: () => import('./components/phone-test/phone-test').then(m => m.PhoneTestComponent) },
];
