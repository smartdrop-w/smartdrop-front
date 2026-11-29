import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../infrastructure/services/auth.service';
import { LanguageService } from '../../../shared/language/language.service';

interface DemoAccount {
  labelEn: string;
  labelEs: string;
  roleTag: string;
  email: string;
  password: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterModule, FormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  email = '';
  password = '';
  showPassword = false;
  showDemoPanel = false;
  errorMessage = '';
  infoMessage = '';
  isLoading = false;

  readonly demoAccounts: DemoAccount[] = [
    {
      labelEn: 'Admin Ops',
      labelEs: 'Admin Ops',
      roleTag: 'ROLE_ADMIN',
      email: 'admin@smartdrop.io',
      password: 'SmartDrop2026!',
    },
    {
      labelEn: 'Home Owner',
      labelEs: 'Jefe de Hogar',
      roleTag: 'ROLE_USER',
      email: 'demo@smartdrop.io',
      password: 'SmartDrop2026!',
    },
    {
      labelEn: 'Craft Brewer',
      labelEs: 'Maestro Cervecero',
      roleTag: 'ROLE_BREWER',
      email: 'brewer@bohorquez.pe',
      password: 'SmartDrop2026!',
    },
  ];

  constructor(
    private authService: AuthService,
    private router: Router,
    public language: LanguageService,
    private cdr: ChangeDetectorRef
  ) {}

  onLogin() {
    this.errorMessage = '';
    this.infoMessage = '';
    if (!this.email || !this.password) {
      this.errorMessage = this.language.text('Please enter your email and password.', 'Por favor, ingresa tu email y contraseña.');
      return;
    }
    this.isLoading = true;
    this.cdr.detectChanges();

    this.authService.login(this.email, this.password).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res && res.requires2FA) {
          if (res.simulatedCode) {
            this.infoMessage = this.language.text(
              'OTP code sent to sandbox inbox: ' + res.simulatedCode,
              'Código OTP enviado a bandeja simulada: ' + res.simulatedCode
            );
          }
          this.router.navigate(['/2fa-verify'], { queryParams: { email: this.email } });
        } else if (res && res.locked) {
          this.errorMessage = res.message || this.language.text('Account temporarily locked after failed attempts.', 'Cuenta bloqueada temporalmente por intentos fallidos.');
        } else if (res && res.unauthorized) {
          this.errorMessage = this.language.text(
            `Invalid credentials (attempt ${res.attempts}/5 before lockout).`,
            `Credenciales incorrectas (intento ${res.attempts}/5 antes de bloqueo temporal).`
          );
        } else if (res === true) {
          this.router.navigate([this.authService.isAdmin() ? '/app/admin/overview' : '/app/dashboard']);
        } else {
          this.errorMessage = this.language.text('Invalid credentials or unregistered user.', 'Credenciales incorrectas o usuario no registrado.');
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.errorMessage = this.language.text('Could not reach authentication server.', 'Error al comunicarse con el servidor.');
        this.cdr.detectChanges();
      }
    });
  }

  applyDemoAccount(account: DemoAccount) {
    this.email = account.email;
    this.password = account.password;
    this.errorMessage = '';
  }

  loginWithDemo(account: DemoAccount) {
    this.applyDemoAccount(account);
    this.onLogin();
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  toggleDemoPanel() {
    this.showDemoPanel = !this.showDemoPanel;
  }
}
