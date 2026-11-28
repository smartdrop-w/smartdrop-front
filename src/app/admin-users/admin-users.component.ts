import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { LanguageService } from '../shared/language/language.service';
import { AuthService } from '../iam/infrastructure/services/auth.service';

interface AdminUserRow {
  id: number;
  fullName: string;
  email: string;
  createdAt: string;
  roles: string[];
  selectedRole: string;
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-users.component.html',
  styleUrls: ['./admin-users.component.scss']
})
export class AdminUsersComponent implements OnInit {
  users: AdminUserRow[] = [];
  availableRoles: string[] = ['ROLE_USER', 'ROLE_ADMIN', 'ROLE_BREWER'];
  message = '';
  isError = false;
  isLoading = false;

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    if (!this.authService.isAdmin()) {
      this.isError = true;
      this.message = 'You do not have permission to view this page.';
      return;
    }

    this.isLoading = true;
    const base = this.authService.apiUrl;

    forkJoin({
      users: this.http.get<any[]>(`${base}/api/iam/auth/users`),
      roles: this.http.get<any[]>(`${base}/api/v1/iam/roles`).pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ users, roles }) => {
        if (roles && roles.length > 0) {
          this.availableRoles = roles.map((r: any) => r.name);
        }
        this.users = (users || []).map((u: any) => ({
          id: u.userId ?? u.id,
          fullName: u.fullName || 'No name',
          email: u.email,
          createdAt: u.createdAt,
          roles: Array.isArray(u.roles) ? u.roles : [],
          selectedRole: this.availableRoles[0] || 'ROLE_USER',
        }));
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isError = true;
        this.message = 'Failed to load users from server.';
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  assignRole(user: AdminUserRow) {
    if (!user.selectedRole) return;
    this.http.post(`${this.authService.apiUrl}/api/iam/auth/assign-role`, {
      userId: user.id,
      roleName: user.selectedRole,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Rol ${user.selectedRole} asignado a ${user.email}.`;
        this.recordAudit('ROLE_CHANGE', `Assigned ${user.selectedRole} to user #${user.id} (${user.email})`);
        this.loadUsers();
      },
      error: () => {
        this.isError = true;
        this.message = `No se pudo asignar el rol ${user.selectedRole}.`;
        this.cdr.detectChanges();
      }
    });
  }

  revokeRole(user: AdminUserRow, roleName: string) {
    this.http.post(`${this.authService.apiUrl}/api/iam/auth/revoke-role`, {
      userId: user.id,
      roleName,
    }).subscribe({
      next: () => {
        this.isError = false;
        this.message = `Rol ${roleName} revocado de ${user.email}.`;
        this.recordAudit('ROLE_CHANGE', `Revoked ${roleName} from user #${user.id} (${user.email})`);
        this.loadUsers();
      },
      error: () => {
        this.isError = true;
        this.message = `No se pudo revocar el rol ${roleName}.`;
        this.cdr.detectChanges();
      }
    });
  }

  private recordAudit(action: string, description: string) {
    const adminId = this.authService.getCurrentUser().id || 1;
    this.http.post(`${this.authService.apiUrl}/api/v1/administration/audit-logs`, {
      adminId,
      action,
      description,
    }).pipe(catchError(() => of(null))).subscribe();
  }
}
