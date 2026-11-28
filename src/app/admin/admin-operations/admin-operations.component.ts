import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
import { AuthService } from '../../iam/infrastructure/services/auth.service';
import { LanguageService } from '../../shared/language/language.service';

@Component({
  selector: 'app-admin-operations',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-operations.component.html',
  styleUrls: ['./admin-operations.component.scss'],
})
export class AdminOperationsComponent implements OnInit {
  carriers: any[] = [];
  routes: any[] = [];
  plans: any[] = [];
  auditLogs: any[] = [];
  isLoading = false;
  message = '';
  isError = false;

  newCarrier = { name: '', contactPhone: '' };
  newRoute = { origin: '', destination: '', assignedCarrierId: 1 };
  newPlan = { name: '', description: '', price: 99.9, duration: 30 };

  readonly routeStatusOptions = ['SCHEDULED', 'IN_TRANSIT', 'COMPLETED'];

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadOperations();
  }

  loadOperations(): void {
    this.isLoading = true;
    const base = this.authService.apiUrl;

    forkJoin({
      carriers: this.http.get<any[]>(`${base}/api/v1/planning/routes/carriers`).pipe(timeout(3500), catchError(() => of([]))),
      routes: this.http.get<any[]>(`${base}/api/v1/planning/routes/routes`).pipe(timeout(3500), catchError(() => of([]))),
      plans: this.http.get<any[]>(`${base}/api/v1/finance/subscriptions/plans`).pipe(timeout(3500), catchError(() => of([]))),
      auditLogs: this.http.get<any[]>(`${base}/api/v1/administration/audit-logs`).pipe(timeout(3500), catchError(() => of([]))),
    }).subscribe((res) => {
      this.carriers = res.carriers || [];
      this.routes = res.routes || [];
      this.plans = res.plans || [];
      this.auditLogs = [...(res.auditLogs || [])].sort((a, b) => (b.logId || 0) - (a.logId || 0));
      if (this.carriers.length > 0) {
        this.newRoute.assignedCarrierId = this.carriers[0].carrierId;
      }
      this.isLoading = false;
      this.cdr.detectChanges();
    });
  }

  createCarrier(): void {
    if (!this.newCarrier.name.trim() || !this.newCarrier.contactPhone.trim()) return;
    this.http.post(`${this.authService.apiUrl}/api/v1/planning/routes/carriers`, this.newCarrier).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Transportista "${this.newCarrier.name}" creado.`;
        this.recordAudit('CARRIER_CREATE', `Registered carrier ${this.newCarrier.name}`);
        this.newCarrier = { name: '', contactPhone: '' };
        this.loadOperations();
      },
      error: () => {
        this.isError = true;
        this.message = 'No se pudo registrar el transportista.';
        this.cdr.detectChanges();
      }
    });
  }

  toggleCarrierStatus(carrier: any): void {
    const nextStatus = carrier.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    this.http.put(`${this.authService.apiUrl}/api/v1/planning/routes/carriers/${carrier.carrierId}/status`, {
      status: nextStatus,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Transportista "${carrier.name}" actualizado a ${nextStatus}.`;
        this.recordAudit('CARRIER_STATUS', `Carrier #${carrier.carrierId} -> ${nextStatus}`);
        this.loadOperations();
      },
      error: () => {
        this.isError = true;
        this.message = 'No se pudo cambiar el estado del transportista.';
        this.cdr.detectChanges();
      }
    });
  }

  reassignCarrier(route: any): void {
    this.http.put(`${this.authService.apiUrl}/api/v1/planning/routes/routes/${route.routeId}/assign`, {
      carrierId: Number(route.assignedCarrierId),
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Ruta #${route.routeId} reasignada al transportista #${route.assignedCarrierId}.`;
        this.recordAudit('ROUTE_ASSIGN', `Assigned carrier #${route.assignedCarrierId} to route #${route.routeId}`);
        this.loadOperations();
      },
      error: () => {
        this.isError = true;
        this.message = `No se pudo reasignar la ruta #${route.routeId}.`;
        this.cdr.detectChanges();
      }
    });
  }

  createRoute(): void {
    if (!this.newRoute.origin.trim() || !this.newRoute.destination.trim()) return;
    this.http.post(`${this.authService.apiUrl}/api/v1/planning/routes/routes`, this.newRoute).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Ruta ${this.newRoute.origin} -> ${this.newRoute.destination} creada.`;
        this.recordAudit('ROUTE_CREATE', `Created route ${this.newRoute.origin} -> ${this.newRoute.destination}`);
        this.newRoute = { origin: '', destination: '', assignedCarrierId: this.carriers[0]?.carrierId || 1 };
        this.loadOperations();
      },
      error: () => {
        this.isError = true;
        this.message = 'No se pudo crear la ruta logística.';
        this.cdr.detectChanges();
      }
    });
  }

  updateRouteStatus(route: any): void {
    this.http.put(`${this.authService.apiUrl}/api/v1/planning/routes/routes/${route.routeId}/status`, {
      status: route.status,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Ruta #${route.routeId} actualizada a ${route.status}.`;
        this.recordAudit('ROUTE_STATUS', `Route #${route.routeId} -> ${route.status}`);
        this.loadOperations();
      },
      error: () => {
        this.isError = true;
        this.message = `No se pudo actualizar la ruta #${route.routeId}.`;
        this.cdr.detectChanges();
      }
    });
  }

  createPlan(): void {
    if (!this.newPlan.name.trim()) return;
    this.http.post(`${this.authService.apiUrl}/api/v1/finance/subscriptions/plans`, this.newPlan).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Plan SaaS "${this.newPlan.name}" publicado.`;
        this.recordAudit('PLAN_CREATE', `Published plan ${this.newPlan.name} ($${this.newPlan.price})`);
        this.newPlan = { name: '', description: '', price: 99.9, duration: 30 };
        this.loadOperations();
      },
      error: () => {
        this.isError = true;
        this.message = 'No se pudo crear el plan SaaS.';
        this.cdr.detectChanges();
      }
    });
  }

  private recordAudit(action: string, description: string): void {
    const adminId = this.authService.getCurrentUser().id || 1;
    this.http.post(`${this.authService.apiUrl}/api/v1/administration/audit-logs`, {
      adminId,
      action,
      description,
    }).pipe(catchError(() => of(null))).subscribe();
  }
}
