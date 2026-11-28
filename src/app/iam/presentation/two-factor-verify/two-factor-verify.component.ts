import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { LanguageService } from '../../../shared/language/language.service';
import { AuthService } from '../../infrastructure/services/auth.service';

@Component({
  selector: 'app-two-factor-verify',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './two-factor-verify.component.html',
  styleUrls: ['./two-factor-verify.component.scss']
})
export class TwoFactorVerifyComponent implements OnInit, OnDestroy {
  code = '';
  message = '';
  isError = false;
  isVerifying = false;
  isResending = false;

  email = '';
  simulatedCode = '';
  remainingSeconds = 0;
  private countdownId: ReturnType<typeof setInterval> | null = null;

  constructor(
    public language: LanguageService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const pending = this.authService.getPending2FA();
    this.route.queryParams.subscribe((params) => {
      this.email = params['email'] || pending?.email || '';
      if (pending && (!params['email'] || pending.email === params['email'])) {
        this.simulatedCode = pending.simulatedCode || '';
        this.startCountdown(pending.expiresAt);
      }
    });
  }

  ngOnDestroy(): void {
    this.stopCountdown();
  }

  get formattedCountdown(): string {
    const mins = Math.floor(this.remainingSeconds / 60);
    const secs = this.remainingSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  useSimulatedCode(): void {
    if (this.simulatedCode) {
      this.code = this.simulatedCode;
    }
  }

  resendCode(): void {
    if (!this.email) {
      this.isError = true;
      this.message = this.language.text('Missing email. Please login again.', 'Falta el correo. Inicia sesión nuevamente.');
      return;
    }
    this.isResending = true;
    this.isError = false;
    this.authService.resend2FA(this.email).subscribe({
      next: (res) => {
        this.isResending = false;
        this.simulatedCode = res?.simulatedCode || '';
        const ttl = res?.expiresInSeconds ?? 300;
        this.startCountdown(Date.now() + ttl * 1000);
        this.message = this.language.text(
          'A new 6-digit OTP code was delivered to the Sandbox Mail Inbox.',
          'Se entregó un nuevo código OTP de 6 dígitos en tu Bandeja Simulada.'
        );
        this.cdr.detectChanges();
      },
      error: () => {
        this.isResending = false;
        this.isError = true;
        this.message = this.language.text(
          'Could not resend code. Verify that 2FA is active for this account.',
          'No se pudo reenviar el código. Verifica que 2FA esté activo en esta cuenta.'
        );
        this.cdr.detectChanges();
      }
    });
  }

  verifyCode(): void {
    this.isError = false;
    if (!this.code || this.code.trim().length !== 6) {
      this.isError = true;
      this.message = this.language.text('Please enter a valid 6-digit code.', 'Ingresa un código válido de 6 dígitos.');
      return;
    }

    if (!this.email) {
      this.isError = true;
      this.message = this.language.text('Missing email. Please login again.', 'Falta el correo. Inicia sesión nuevamente.');
      return;
    }

    this.isVerifying = true;
    this.cdr.detectChanges();
    this.authService.verify2FA(this.email, this.code.trim()).subscribe({
      next: (success) => {
        this.isVerifying = false;
        if (success) {
          this.stopCountdown();
          this.router.navigate([this.authService.isAdmin() ? '/app/admin/overview' : '/app/dashboard']);
        } else {
          this.isError = true;
          this.message = this.language.text(
            'Invalid or expired verification code. Try resending a new code.',
            'Código de verificación inválido o expirado. Reenvía uno nuevo.'
          );
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.isVerifying = false;
        this.isError = true;
        this.message = this.language.text('Error verifying code.', 'Error al verificar el código.');
        this.cdr.detectChanges();
      }
    });
  }

  private startCountdown(expiresAt: number): void {
    this.stopCountdown();
    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      this.remainingSeconds = diff;
      if (diff <= 0) {
        this.stopCountdown();
      }
      this.cdr.detectChanges();
    };
    updateRemaining();
    this.countdownId = setInterval(updateRemaining, 1000);
  }

  private stopCountdown(): void {
    if (this.countdownId) {
      clearInterval(this.countdownId);
      this.countdownId = null;
    }
  }
}
