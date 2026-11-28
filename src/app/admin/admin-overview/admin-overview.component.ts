import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../iam/infrastructure/services/auth.service';
import { LanguageService } from '../../shared/language/language.service';

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-overview.component.html',
  styleUrls: ['./admin-overview.component.scss'],
})
export class AdminOverviewComponent implements OnInit {
  isLoading = false;
  kpis = {
    users: 0,
    tanks: 0,
    sensors: 0,
    openTickets: 0,
    openIncidents: 0,
    unresolvedAlerts: 0,
    routes: 0,
    plans: 0,
  };

  tokenToValidate = '';
  jwtValidationResult: any = null;
  jwtError = '';
  isValidatingJwt = false;

  strategyForm = {
    liquidType: 'WATER',
    metricValue: 7.8,
    threshold: 5.0,
    hourOfDay: 3,
  };
  strategyResult: any = null;
  strategyError = '';
  isEvaluatingStrategy = false;

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.tokenToValidate = this.authService.getCurrentUser().token || '';
    this.loadOverview();
  }

  loadOverview(): void {
    this.isLoading = true;
    const base = this.authService.apiUrl;

    forkJoin({
      users: this.http.get<any[]>(`${base}/api/iam/auth/users`).pipe(catchError(() => of([]))),
      tanks: this.http.get<any[]>(`${base}/api/v1/inventory/tanks`).pipe(catchError(() => of([]))),
      sensors: this.http.get<any[]>(`${base}/api/v1/inventory/devices`).pipe(catchError(() => of([]))),
      tickets: this.http.get<any[]>(`${base}/api/v1/support/management/tickets`).pipe(catchError(() => of([]))),
      incidents: this.http.get<any[]>(`${base}/api/v1/support/management/incidents`).pipe(catchError(() => of([]))),
      alerts: this.http.get<any[]>(`${base}/api/v1/support/alerts`).pipe(catchError(() => of([]))),
      routes: this.http.get<any[]>(`${base}/api/v1/planning/routes/routes`).pipe(catchError(() => of([]))),
      plans: this.http.get<any[]>(`${base}/api/v1/finance/subscriptions/plans`).pipe(catchError(() => of([]))),
    }).subscribe((res) => {
      this.kpis = {
        users: res.users.length,
        tanks: res.tanks.length,
        sensors: res.sensors.length,
        openTickets: res.tickets.filter((t: any) => t.status !== 'RESOLVED' && t.status !== 'CLOSED').length,
        openIncidents: res.incidents.filter((i: any) => i.status !== 'RESOLVED' && i.status !== 'CLOSED').length,
        unresolvedAlerts: res.alerts.filter((a: any) => !a.resolved).length,
        routes: res.routes.length,
        plans: res.plans.length,
      };
      this.isLoading = false;
      this.cdr.detectChanges();
    });
  }

  validateJwt(): void {
    this.jwtError = '';
    this.jwtValidationResult = null;
    if (!this.tokenToValidate.trim()) {
      this.jwtError = this.language.text('Paste a JWT token to inspect.', 'Pega un token JWT para inspeccionar.');
      return;
    }

    this.isValidatingJwt = true;
    this.http.post<any>(`${this.authService.apiUrl}/api/iam/auth/validate-token`, {
      token: this.tokenToValidate.trim(),
    }).subscribe({
      next: (res) => {
        this.jwtValidationResult = res;
        this.isValidatingJwt = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.jwtError = this.language.text('JWT validation request failed.', 'Error al validar el token JWT.');
        this.isValidatingJwt = false;
        this.cdr.detectChanges();
      }
    });
  }

  evaluateStrategy(): void {
    this.strategyError = '';
    this.strategyResult = null;
    this.isEvaluatingStrategy = true;

    this.http.post<any>(`${this.authService.apiUrl}/api/v1/analytics/alerts/evaluate`, this.strategyForm).subscribe({
      next: (res) => {
        this.strategyResult = res;
        this.isEvaluatingStrategy = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.strategyError = this.language.text('Strategy evaluation failed.', 'Error al evaluar la estrategia de alerta.');
        this.isEvaluatingStrategy = false;
        this.cdr.detectChanges();
      }
    });
  }
}
