import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { LanguageService } from '../../../shared/language/language.service';
import { AuthService } from '../../infrastructure/services/auth.service';

@Component({
  selector: 'app-two-factor-setup',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './two-factor-setup.component.html',
  styleUrls: ['./two-factor-setup.component.scss']
})
export class TwoFactorSetupComponent {
  message = '';
  isError = false;
  isSubmitting = false;
  enabledSuccess = false;

  constructor(
    public language: LanguageService,
    private router: Router,
    private authService: AuthService
  ) {}

  get currentEmail(): string {
    return this.authService.getCurrentUser().email;
  }

  get returnRoute(): string {
    return this.authService.isAdmin() ? '/app/admin/overview' : '/app/dashboard';
  }

  enable2FA() {
    const email = this.currentEmail;
    if (!email) {
      this.isError = true;
      this.message = 'No active session email found.';
      return;
    }

    this.isSubmitting = true;
    this.isError = false;
    this.message = '';

    this.authService.enable2FA(email).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.enabledSuccess = true;
        this.message = this.language.text(
          `Email OTP Two-Factor Authentication is now active for ${email}. On your next login, a 6-digit OTP code (5-minute validity) will appear in the Sandbox Mail Inbox.`,
          `La autenticación 2FA por correo OTP quedó activa para ${email}. En tu próximo inicio de sesión recibirás un código de 6 dígitos (vigencia 5 minutos) en la Bandeja Simulada.`
        );
      },
      error: () => {
        this.isSubmitting = false;
        this.isError = true;
        this.message = this.language.text(
          'Could not enable 2FA right now. Please try again.',
          'No se pudo activar 2FA en este momento. Intenta nuevamente.'
        );
      }
    });
  }

  goBackToApp() {
    this.router.navigate([this.returnRoute]);
  }
}
