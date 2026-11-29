import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { LanguageService } from '../shared/language/language.service';
import { AuthService, SmartDropUser } from '../iam/infrastructure/services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss'],
})
export class ProfileComponent implements OnInit {
  currentUser: SmartDropUser = { email: '', fullName: '' };
  editName = '';
  currentPassword = '';
  newPassword = '';
  confirmNewPassword = '';
  is2FAEnabled = false;
  showDisableWarning = false;
  securityEvents: any[] = [];
  isRefreshingSession = false;
  message = '';
  isError = false;

  constructor(
    public language: LanguageService,
    private authService: AuthService,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();
    this.editName = this.currentUser.fullName;
    this.load2FAStatus();
    this.loadSecurityEvents();
  }

  get userInitial(): string {
    return (this.currentUser.fullName || 'U').charAt(0).toUpperCase();
  }

  updateName() {
    const trimmedName = this.editName.trim();
    if (!trimmedName) {
      this.showMessage('Name cannot be empty.', true);
      return;
    }

    const userId = this.currentUser.id || 1;
    this.http.get<any>(`${this.authService.apiUrl}/api/v1/profiles/by-user/${userId}`).subscribe({
      next: (profile) => {
        if (profile && profile.profileId) {
          this.saveProfileAndSyncName(trimmedName, profile, true);
        } else {
          this.saveProfileAndSyncName(trimmedName, null, false);
        }
      },
      error: () => this.saveProfileAndSyncName(trimmedName, null, false),
    });
  }

  private saveProfileAndSyncName(trimmedName: string, profile: any, isUpdate: boolean) {
    const userId = this.currentUser.id || 1;
    const request$ = isUpdate
      ? this.http.put<any>(`${this.authService.apiUrl}/api/v1/profiles/${profile.profileId}`, {
          fullName: trimmedName,
          email: this.currentUser.email,
          language: profile.language || 'en',
          notificationsEnabled: profile.notificationsEnabled ?? true,
        })
      : this.http.post<any>(`${this.authService.apiUrl}/api/v1/profiles`, {
          userId,
          fullName: trimmedName,
          email: this.currentUser.email,
          language: 'en',
          notificationsEnabled: true,
        });

    request$.subscribe({
      next: () => this.syncIamName(trimmedName, isUpdate ? 'Profile updated successfully.' : 'Profile created and updated.'),
      error: () => this.showMessage(isUpdate ? 'Error updating profile.' : 'Error creating profile.', true),
    });
  }

  private syncIamName(trimmedName: string, successMessage: string) {
    this.http.put<any>(`${this.authService.apiUrl}/api/iam/auth/change-name`, {
      email: this.currentUser.email,
      newName: trimmedName,
    }).subscribe({
      next: () => {
        this.currentUser.fullName = trimmedName;
        this.authService.updateCurrentUserName(trimmedName);
        this.showMessage(successMessage);
        this.cdr.detectChanges();
      },
      error: () => {
        this.showMessage('Error updating account name in IAM.', true);
        this.cdr.detectChanges();
      },
    });
  }

  changePassword() {
    if (!this.currentPassword || !this.newPassword) {
      this.showMessage('Please fill in all password fields.', true);
      return;
    }

    if (this.newPassword !== this.confirmNewPassword) {
      this.showMessage('New passwords do not match.', true);
      return;
    }

    if (this.newPassword.length < 6) {
      this.showMessage('New password must be at least 6 characters.', true);
      return;
    }

    this.http.put<any>(`${this.authService.apiUrl}/api/iam/auth/change-password`, {
      email: this.currentUser.email,
      currentPassword: this.currentPassword,
      newPassword: this.newPassword
    }).subscribe({
      next: () => {
        this.showMessage('Password changed successfully.');
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmNewPassword = '';
        this.cdr.detectChanges();
      },
      error: () => {
        this.showMessage('Incorrect current password or server error.', true);
        this.cdr.detectChanges();
      }
    });
  }

  toggle2FA() {
    if (this.is2FAEnabled) {
      // User wants to DISABLE → show warning
      this.showDisableWarning = true;
    } else {
      // User wants to ENABLE
      this.authService.enable2FA(this.currentUser.email).subscribe({
        next: () => {
          this.is2FAEnabled = true;
          this.showMessage('Two-Factor Authentication enabled. You will receive a 6-digit code by email on each login.');
          this.cdr.detectChanges();
        },
        error: () => {
          this.showMessage('Error enabling 2FA.', true);
          this.cdr.detectChanges();
        }
      });
    }
  }

  cancelDisable2FA() {
    this.showDisableWarning = false;
  }

  confirmDisable2FA() {
    this.showDisableWarning = false;
    this.http.post<any>(`${this.authService.apiUrl}/api/iam/auth/2fa/disable`, {
      email: this.currentUser.email
    }).subscribe({
      next: () => {
        this.is2FAEnabled = false;
        this.showMessage('Two-Factor Authentication has been DISABLED. Your account is less secure.');
        this.cdr.detectChanges();
      },
      error: () => {
        this.showMessage('Error disabling 2FA.', true);
        this.cdr.detectChanges();
      }
    });
  }

  private load2FAStatus() {
    this.http.get<any>(`${this.authService.apiUrl}/api/iam/auth/2fa/status/${this.currentUser.email}`).subscribe({
      next: (res) => {
        this.is2FAEnabled = res?.enabled || false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.is2FAEnabled = false;
        this.cdr.detectChanges();
      }
    });
  }

  loadSecurityEvents() {
    const userId = this.currentUser.id || 1;
    this.http.get<any[]>(`${this.authService.apiUrl}/api/iam/auth/security-events/user/${userId}`).subscribe({
      next: (events) => {
        this.securityEvents = events || [];
        this.cdr.detectChanges();
      },
      error: () => {
        this.securityEvents = [];
        this.cdr.detectChanges();
      }
    });
  }

  rotateSessionToken() {
    this.isRefreshingSession = true;
    this.authService.refreshSession().subscribe({
      next: (ok) => {
        this.isRefreshingSession = false;
        if (ok) {
          this.currentUser = this.authService.getCurrentUser();
          this.showMessage(this.language.text('Session JWT rotated and previous jti revoked.', 'JWT de sesión rotado y token anterior revocado.'));
          this.loadSecurityEvents();
        } else {
          this.showMessage(this.language.text('No active JWT session available to rotate.', 'No hay una sesión JWT activa para rotar.'), true);
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.isRefreshingSession = false;
        this.showMessage('Could not rotate JWT session.', true);
        this.cdr.detectChanges();
      }
    });
  }

  private showMessage(msg: string, error = false) {
    this.message = msg;
    this.isError = error;
    setTimeout(() => {
      this.message = '';
      this.cdr.detectChanges();
    }, 5000);
  }
}
