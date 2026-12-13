import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { authGuard } from './auth.guard';

const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Café Arôme · Coffee house in Tunis' },
  {
    path: 'menu',
    title: 'Menu · Café Arôme',
    loadComponent: () => import('./pages/menu-page/menu-page.component').then(m => m.MenuPageComponent)
  },
  {
    path: 'reserve',
    title: 'Reserve a table · Café Arôme',
    loadComponent: () => import('./pages/reserve-page/reserve-page.component').then(m => m.ReservePageComponent)
  },
  {
    path: 'my-reservation',
    title: 'My reservation · Café Arôme',
    loadComponent: () => import('./pages/my-reservation/my-reservation.component').then(m => m.MyReservationComponent)
  },
  {
    path: 'login',
    title: 'Staff login · Café Arôme',
    loadComponent: () => import('./login-admin/login-admin.component').then(m => m.LoginAdminComponent)
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () => import('./admin/admin-layout/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      {
        path: '',
        title: 'Overview · Dashboard',
        loadComponent: () => import('./admin/overview/overview.component').then(m => m.OverviewComponent)
      },
      {
        path: 'reservations',
        title: 'Reservations · Dashboard',
        loadComponent: () => import('./admin-reservations/admin-reservations.component').then(m => m.AdminReservationsComponent)
      },
      {
        path: 'check-in',
        title: 'Check-in · Dashboard',
        loadComponent: () => import('./admin/check-in/check-in.component').then(m => m.CheckInComponent)
      },
      {
        path: 'floor-plan',
        title: 'Floor plan · Dashboard',
        loadComponent: () => import('./admin/floor-plan-editor/floor-plan-editor.component').then(m => m.FloorPlanEditorComponent)
      },
      {
        path: 'products',
        title: 'Products · Dashboard',
        loadComponent: () => import('./admin/products/products.component').then(m => m.ProductsComponent)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, {
    anchorScrolling: 'enabled',
    scrollPositionRestoration: 'enabled'
  })],
  exports: [RouterModule]
})
export class AppRoutingModule { }
