import { Routes } from '@angular/router';
import { LoginComponent } from './iam/presentation/login/login';
import { RegisterComponent } from './iam/presentation/register/register';
import { authGuard, adminGuard, customerGuard } from './iam/infrastructure/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  {
    path: 'forgot-password',
    loadComponent: () => import('./iam/presentation/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent)
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./iam/presentation/reset-password/reset-password.component').then(m => m.ResetPasswordComponent)
  },
  {
    path: '2fa-verify',
    loadComponent: () => import('./iam/presentation/two-factor-verify/two-factor-verify.component').then(m => m.TwoFactorVerifyComponent)
  },
  { path: 'dashboard', redirectTo: 'app/dashboard', pathMatch: 'full' },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./shared/layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        canActivate: [customerGuard],
        loadComponent: () =>
          import('./dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'alerts',
        canActivate: [customerGuard],
        loadComponent: () =>
          import('./alerts/alerts.component').then((m) => m.AlertsComponent),
      },
      {
        path: 'reports',
        canActivate: [customerGuard],
        loadComponent: () =>
          import('./reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: 'business',
        canActivate: [customerGuard],
        loadComponent: () =>
          import('./business/business.component').then((m) => m.BusinessComponent),
      },
      {
        path: 'support',
        canActivate: [customerGuard],
        loadComponent: () =>
          import('./support/support.component').then((m) => m.SupportComponent),
      },
      {
        path: 'billing',
        canActivate: [customerGuard],
        loadComponent: () =>
          import('./billing/billing.component').then((m) => m.BillingComponent),
      },
      {
        path: 'admin/overview',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./admin/admin-overview/admin-overview.component').then((m) => m.AdminOverviewComponent),
      },
      {
        path: 'admin/users',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./admin-users/admin-users.component').then((m) => m.AdminUsersComponent),
      },
      {
        path: 'admin/fleet',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./admin/admin-fleet/admin-fleet.component').then((m) => m.AdminFleetComponent),
      },
      {
        path: 'admin/incidents',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./admin/admin-incidents/admin-incidents.component').then((m) => m.AdminIncidentsComponent),
      },
      {
        path: 'admin/operations',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./admin/admin-operations/admin-operations.component').then((m) => m.AdminOperationsComponent),
      },
      { path: 'admin-users', redirectTo: 'admin/users', pathMatch: 'full' },
      {
        path: 'profile',
        loadComponent: () =>
          import('./profile/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'settings/2fa',
        loadComponent: () =>
          import('./iam/presentation/two-factor-setup/two-factor-setup.component').then((m) => m.TwoFactorSetupComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
