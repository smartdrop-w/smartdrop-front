import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../iam/infrastructure/services/auth.service';
import { LanguageService } from '../../shared/language/language.service';

@Component({
  selector: 'app-admin-incidents',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-incidents.component.html',
  styleUrls: ['./admin-incidents.component.scss'],
})
export class AdminIncidentsComponent implements OnInit {
  tickets: any[] = [];
  incidents: any[] = [];
  alerts: any[] = [];
  isLoading = false;
  message = '';
  isError = false;

  newIncident = {
    title: '',
    description: '',
    status: 'OPEN',
  };

  readonly statusOptions = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading = true;
    const base = this.authService.apiUrl;

    forkJoin({
      tickets: this.http.get<any[]>(`${base}/api/v1/support/management/tickets`).pipe(catchError(() => of([]))),
      incidents: this.http.get<any[]>(`${base}/api/v1/support/management/incidents`).pipe(catchError(() => of([]))),
      alerts: this.http.get<any[]>(`${base}/api/v1/support/alerts`).pipe(catchError(() => of([]))),
    }).subscribe((res) => {
      this.tickets = res.tickets || [];
      this.incidents = res.incidents || [];
      this.alerts = res.alerts || [];
      this.isLoading = false;
      this.cdr.detectChanges();
    });
  }

  updateTicketStatus(ticket: any): void {
    this.http.put(`${this.authService.apiUrl}/api/v1/support/management/tickets/${ticket.ticketId}/status`, {
      status: ticket.status,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Ticket #${ticket.ticketId} actualizado a ${ticket.status}.`;
        this.recordAudit('TICKET_UPDATE', `Ticket #${ticket.ticketId} marked ${ticket.status}`);
        this.loadData();
      },
      error: () => {
        this.isError = true;
        this.message = `No se pudo actualizar el ticket #${ticket.ticketId}.`;
        this.cdr.detectChanges();
      }
    });
  }

  createIncident(): void {
    if (!this.newIncident.title.trim() || !this.newIncident.description.trim()) {
      this.isError = true;
      this.message = 'Completa título y descripción del incidente técnico.';
      return;
    }
    const adminId = this.authService.getCurrentUser().id || 1;
    this.http.post(`${this.authService.apiUrl}/api/v1/support/management/incidents`, {
      adminId,
      ...this.newIncident,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = 'Incidente técnico registrado.';
        this.recordAudit('INCIDENT_CREATE', `Opened incident: ${this.newIncident.title}`);
        this.newIncident = { title: '', description: '', status: 'OPEN' };
        this.loadData();
      },
      error: () => {
        this.isError = true;
        this.message = 'Error al registrar el incidente técnico.';
        this.cdr.detectChanges();
      }
    });
  }

  updateIncidentStatus(incident: any): void {
    this.http.put(`${this.authService.apiUrl}/api/v1/support/management/incidents/${incident.incidentId}/status`, {
      status: incident.status,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Incidente #${incident.incidentId} actualizado a ${incident.status}.`;
        this.recordAudit('INCIDENT_UPDATE', `Incident #${incident.incidentId} -> ${incident.status}`);
        this.loadData();
      },
      error: () => {
        this.isError = true;
        this.message = `No se pudo actualizar el incidente #${incident.incidentId}.`;
        this.cdr.detectChanges();
      }
    });
  }

  resolveAlert(alertId: number): void {
    this.http.put(`${this.authService.apiUrl}/api/v1/support/alerts/${alertId}/resolve`, {}).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Alerta #${alertId} marcada como resuelta.`;
        this.recordAudit('ALERT_RESOLVE', `Resolved alert #${alertId}`);
        this.loadData();
      },
      error: () => {
        this.isError = true;
        this.message = `No se pudo resolver la alerta #${alertId}.`;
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
