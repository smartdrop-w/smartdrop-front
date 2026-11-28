import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { LanguageService } from '../shared/language/language.service';
import { AuthService } from '../iam/infrastructure/services/auth.service';

interface Tank {
  tankId?: number;
  name: string;
  capacity: number;
  current: number;
  liquidType?: string;
}

@Component({
  selector: 'app-business',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './business.component.html',
  styleUrls: ['./business.component.scss'],
})
export class BusinessComponent implements OnInit {
  tanks: Tank[] = [];

  showForm = false;
  editingIndex: number | null = null;
  form: Tank = this.emptyTank();
  message = '';
  isSaving = false;

  // Consumptions integration (POST /api/v1/inventory/consumptions)
  showConsumptionForm = false;
  selectedTankForConsumption: Tank | null = null;
  consumptionForm = { volumeUsed: 50, usageContext: 'Proceso de producción y lavado' };
  isRecordingConsumption = false;
  recentConsumptions: any[] = [];
  tankStatuses: Record<number, any> = {};

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.load();
  }

  get closeToReplenish() {
    return this.tanks.filter((tank) => this.getLevel(tank) < 30).length;
  }

  get savings() {
    return this.tanks.reduce((sum, tank) => sum + Math.round((tank.capacity - tank.current) * 0.12), 0);
  }

  get fillAverage() {
    if (!this.tanks.length) return '0 h';
    const hours = this.tanks.reduce((sum, tank) => sum + ((tank.capacity - tank.current) / 1000), 0) / this.tanks.length;
    return `${Math.max(0.2, hours).toFixed(1)} h`;
  }

  getLevel(tank: Tank): number {
    return tank.capacity ? Math.round((tank.current / tank.capacity) * 100) : 0;
  }

  openForm(index?: number) {
    this.editingIndex = (typeof index === 'number' && this.tanks[index]) ? index : null;
    this.form = (typeof index === 'number' && this.tanks[index]) ? { ...this.tanks[index] } : this.emptyTank();
    this.showForm = true;
  }

  saveTank() {
    if (!this.form.name || this.form.capacity <= 0) {
      this.message = 'Tank name and capacity are required.';
      return;
    }

    const payload = {
      name: this.form.name,
      capacity: Number(this.form.capacity),
      current: Math.min(Number(this.form.current) || 0, Number(this.form.capacity)),
      liquidType: this.form.liquidType || 'WATER'
    };

    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    if (this.editingIndex === null) {
      this.http.post<Tank>(`${this.authService.apiUrl}/api/v1/inventory/tanks`, { ...payload, userId }).subscribe({
        next: (res) => {
          this.tanks.unshift(res);
          this.message = 'Tank added.';
          this.showForm = false;
          this.form = this.emptyTank();
          this.cdr.detectChanges();
        },
        error: () => {
          this.message = 'Could not add tank. Please try again.';
          this.cdr.detectChanges();
        }
      });
    } else {
      const existing = this.tanks[this.editingIndex];
      if (existing && existing.tankId) {
        this.http.put<Tank>(`${this.authService.apiUrl}/api/v1/inventory/tanks/${existing.tankId}`, payload).subscribe({
          next: (res) => {
            this.tanks[this.editingIndex!] = res;
            this.message = 'Tank updated.';
            this.showForm = false;
            this.form = this.emptyTank();
            this.editingIndex = null;
            this.cdr.detectChanges();
          },
          error: () => {
            this.message = 'Could not update tank. Please try again.';
            this.cdr.detectChanges();
          }
        });
      }
    }
  }

  replenish(index: number) {
    const tank = this.tanks[index];
    if (!tank) return;
    if (tank.tankId) {
      this.http.put<Tank>(`${this.authService.apiUrl}/api/v1/inventory/tanks/${tank.tankId}/replenish`, {}).subscribe({
        next: (res) => {
          this.tanks[index] = res;
          this.message = `${tank.name} replenished.`;
          this.cdr.detectChanges();
        },
        error: () => {
          this.message = 'Could not replenish tank.';
          this.cdr.detectChanges();
        }
      });
    } else {
      tank.current = tank.capacity;
      this.message = `${tank.name} replenished.`;
    }
  }

  removeTank(index: number) {
    const tank = this.tanks[index];
    if (!tank) return;
    if (tank.tankId) {
      this.http.delete(`${this.authService.apiUrl}/api/v1/inventory/tanks/${tank.tankId}`).subscribe({
        next: () => {
          this.tanks.splice(index, 1);
          this.message = `${tank.name} removed.`;
          this.cdr.detectChanges();
        },
        error: () => {
          this.message = 'Could not remove tank.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.tanks.splice(index, 1);
      this.message = `${tank.name} removed.`;
    }
  }

  openConsumptionModal(tank: Tank) {
    this.selectedTankForConsumption = tank;
    this.consumptionForm = {
      volumeUsed: Math.min(50, tank.current > 0 ? tank.current : 20),
      usageContext: 'Proceso de cocción y lavado de tanque'
    };
    this.showConsumptionForm = true;
    this.showForm = false;
  }

  recordConsumption() {
    if (!this.selectedTankForConsumption || !this.selectedTankForConsumption.tankId) {
      this.message = 'Selecciona un tanque válido para registrar consumo.';
      return;
    }
    const vol = Number(this.consumptionForm.volumeUsed);
    if (vol <= 0) {
      this.message = 'El volumen a consumir debe ser mayor a 0 L.';
      return;
    }
    if (vol > this.selectedTankForConsumption.current) {
      this.message = `El volumen excede el líquido actual del tanque (${this.selectedTankForConsumption.current}L).`;
      return;
    }
    const context = (this.consumptionForm.usageContext || 'Consumo operativo').substring(0, 50);

    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    this.isRecordingConsumption = true;
    this.http.post<any>(`${this.authService.apiUrl}/api/v1/inventory/consumptions`, {
      userId,
      volumeUsed: vol,
      usageContext: context
    }).subscribe({
      next: () => {
        // Update tank local current volume
        this.selectedTankForConsumption!.current = Math.max(0, this.selectedTankForConsumption!.current - vol);
        
        // Sync updated tank level with backend
        this.http.put<Tank>(`${this.authService.apiUrl}/api/v1/inventory/tanks/${this.selectedTankForConsumption!.tankId}`, {
          name: this.selectedTankForConsumption!.name,
          capacity: this.selectedTankForConsumption!.capacity,
          current: this.selectedTankForConsumption!.current,
          liquidType: this.selectedTankForConsumption!.liquidType || 'WATER'
        }).subscribe();

        this.message = `Consumo de ${vol}L registrado con éxito en ${this.selectedTankForConsumption!.name}.`;
        this.showConsumptionForm = false;
        this.isRecordingConsumption = false;
        this.loadConsumptions(userId);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isRecordingConsumption = false;
        this.message = err?.error?.detail || 'Error al registrar consumo en el servidor.';
        this.cdr.detectChanges();
      }
    });
  }

  private emptyTank(): Tank {
    return { name: '', capacity: 5000, current: 0, liquidType: 'WATER' };
  }

  liquidTypes = ['WATER', 'INDUSTRIAL_WATER', 'FUEL', 'CHEMICAL', 'DAIRY', 'OTHER'];

  getLiquidLabel(type?: string): string {
    const map: Record<string, string> = {
      WATER: 'liquidWater',
      INDUSTRIAL_WATER: 'liquidIndustrial',
      FUEL: 'liquidFuel',
      CHEMICAL: 'liquidChemical',
      DAIRY: 'liquidDairy',
      OTHER: 'liquidOther'
    };
    return this.language.t(map[type || 'WATER'] || 'liquidWater');
  }

  private load() {
    const user = this.authService.getCurrentUser();
    const userId = user.id || 1;

    this.http.get<Tank[]>(`${this.authService.apiUrl}/api/v1/inventory/tanks/user/${userId}`).subscribe({
      next: (data) => {
        this.tanks = data || [];
        this.cdr.detectChanges();
      },
      error: () => {
        this.tanks = [];
        this.cdr.detectChanges();
      }
    });

    this.loadConsumptions(userId);
  }

  checkTankStatus(tank: Tank) {
    if (!tank.tankId) return;
    this.http.get<any>(`${this.authService.apiUrl}/api/v1/inventory/tanks/${tank.tankId}/status`).subscribe({
      next: (status) => {
        this.tankStatuses[tank.tankId!] = status;
        this.message = `${tank.name}: ${status.status} (${Math.round(status.percentage ?? 0)}%)`;
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = 'Could not verify live tank status.';
      }
    });
  }

  private loadConsumptions(userId: number) {
    this.http.get<any[]>(`${this.authService.apiUrl}/api/v1/inventory/consumptions/user/${userId}`).subscribe({
      next: (list) => {
        this.recentConsumptions = (list || []).slice(0, 6);
        this.cdr.detectChanges();
      },
      error: () => {
        this.recentConsumptions = [];
      }
    });
  }
}
