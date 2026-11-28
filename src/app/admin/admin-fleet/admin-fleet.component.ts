import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../iam/infrastructure/services/auth.service';
import { LanguageService } from '../../shared/language/language.service';

@Component({
  selector: 'app-admin-fleet',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-fleet.component.html',
  styleUrls: ['./admin-fleet.component.scss'],
})
export class AdminFleetComponent implements OnInit {
  tanks: any[] = [];
  devices: any[] = [];
  configs: Array<{ configId?: number; parameterKey: string; parameterValue: string; updatedAt?: string }> = [];
  isLoading = false;
  message = '';
  isError = false;

  telemetryForm = {
    deviceId: 1,
    userId: 1,
    tankId: 1,
    sensorType: 'ULTRASONIC_LEVEL',
    sensorId: 'DEV-US-001',
    rawType: 'ULTRASONIC',
    rawValue: 45,
    unit: 'CM',
  };
  telemetryResult: any = null;
  isSendingTelemetry = false;

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadFleet();
  }

  loadFleet(): void {
    this.isLoading = true;
    const base = this.authService.apiUrl;

    forkJoin({
      tanks: this.http.get<any[]>(`${base}/api/v1/inventory/tanks`).pipe(catchError(() => of([]))),
      devices: this.http.get<any[]>(`${base}/api/v1/inventory/devices`).pipe(catchError(() => of([]))),
      configs: this.http.get<any[]>(`${base}/api/v1/administration/configs`).pipe(catchError(() => of([]))),
    }).subscribe((res) => {
      this.tanks = res.tanks || [];
      this.devices = res.devices || [];
      this.configs = (res.configs || []).map((c: any) => ({ ...c }));
      if (this.tanks.length > 0 && !this.telemetryForm.tankId) {
        this.telemetryForm.tankId = this.tanks[0].tankId;
        this.telemetryForm.userId = this.tanks[0].userId;
      }
      this.isLoading = false;
      this.cdr.detectChanges();
    });
  }

  fillPercentage(tank: any): number {
    if (!tank?.capacity) return 0;
    return Math.min(100, Math.round(((tank.current || 0) / tank.capacity) * 100));
  }

  saveConfig(cfg: { parameterKey: string; parameterValue: string }): void {
    this.http.put(`${this.authService.apiUrl}/api/v1/administration/configs`, {
      parameterKey: cfg.parameterKey,
      parameterValue: cfg.parameterValue,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Parámetro ${cfg.parameterKey} actualizado a "${cfg.parameterValue}".`;
        this.recordAudit('CONFIG_UPDATE', `Updated ${cfg.parameterKey}=${cfg.parameterValue}`);
        this.loadFleet();
      },
      error: () => {
        this.isError = true;
        this.message = `Error al actualizar ${cfg.parameterKey}.`;
        this.cdr.detectChanges();
      }
    });
  }

  ingestTelemetry(): void {
    this.isSendingTelemetry = true;
    this.telemetryResult = null;
    const payload = {
      ...this.telemetryForm,
      epochTimestamp: Date.now(),
    };

    this.http.post<any>(`${this.authService.apiUrl}/api/v1/inventory/devices/telemetry`, payload).subscribe({
      next: (res) => {
        this.telemetryResult = res;
        this.isSendingTelemetry = false;
        this.isError = false;
        this.message = `Telemetría procesada para ${res.sensorId}.`;
        this.recordAudit('SENSOR_RECALIBRATE', `Simulated telemetry (${payload.sensorType}=${payload.rawValue} ${payload.unit}) on tank #${payload.tankId}`);
        this.loadFleet();
      },
      error: () => {
        this.isSendingTelemetry = false;
        this.isError = true;
        this.message = 'No se pudo ingestar la telemetría simulada.';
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
