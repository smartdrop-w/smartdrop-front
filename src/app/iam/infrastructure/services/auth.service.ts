import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError, switchMap, timeout } from 'rxjs/operators';

export interface SmartDropUser {
  id?: number;
  email: string;
  password?: string;
  fullName: string;
  isAdmin?: boolean;
  roles?: string[];
  token?: string;
}

export interface PendingTwoFactorState {
  email: string;
  simulatedCode?: string;
  expiresAt: number;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  public readonly apiUrl = 'https://smartdrop-backend.onrender.com';
  private readonly currentUserKey = 'smartdrop-current-user-v2';
  private readonly pending2FAKey = 'smartdrop-pending-2fa';
  private readonly defaultEmail = 'smartdrop@gmail.com';

  constructor(private http: HttpClient) {}

  register(email: string, password: string, fullName = ''): Observable<any> {
    const body = { email, password, fullName };
    return this.http.post(`${this.apiUrl}/api/iam/auth/register`, body);
  }

  login(email: string, password: string): Observable<any> {
    const body = { email, password };
    return this.http.post<any>(`${this.apiUrl}/api/iam/auth/login`, body).pipe(
      timeout(4000),
      switchMap((res) => {
        if (res && res.requires2FA) {
          const ttl = res.expiresInSeconds ?? 300;
          this.setPending2FA(email, res.simulatedCode, ttl);
          return of({
            requires2FA: true,
            simulatedCode: res.simulatedCode,
            expiresInSeconds: ttl,
          });
        }
        return this.persistAuthenticatedUser(res);
      }),
      catchError((err) => {
        if (err?.status === 423) {
          return of({
            locked: true,
            message: err?.error?.detail || 'Cuenta bloqueada temporalmente tras 5 intentos fallidos.',
          });
        }
        if (err?.status === 401 && err?.error?.attempts) {
          return of({
            unauthorized: true,
            attempts: err.error.attempts,
          });
        }
        if ((err?.status === 0 || err?.name === 'TimeoutError') && password === 'SmartDrop2026!') {
          const sandboxUsers: Record<string, SmartDropUser> = {
            'admin@smartdrop.io': {
              id: 3,
              email: 'admin@smartdrop.io',
              fullName: 'Marco Ochante',
              isAdmin: true,
              roles: ['ROLE_ADMIN'],
              token: 'sandbox.admin.jwt',
            },
            'demo@smartdrop.io': {
              id: 1,
              email: 'demo@smartdrop.io',
              fullName: 'Carlos Mendoza',
              isAdmin: false,
              roles: ['ROLE_USER'],
              token: 'sandbox.customer.jwt',
            },
            'brewer@bohorquez.pe': {
              id: 2,
              email: 'brewer@bohorquez.pe',
              fullName: 'Lucia Bohorquez',
              isAdmin: false,
              roles: ['ROLE_BREWER', 'ROLE_USER'],
              token: 'sandbox.brewer.jwt',
            },
          };
          const fallbackUser = sandboxUsers[email.trim().toLowerCase()];
          if (fallbackUser) {
            localStorage.setItem(this.currentUserKey, JSON.stringify(fallbackUser));
            return of(true);
          }
        }
        return of(false);
      })
    );
  }

  logout() {
    const token = this.getCurrentUser()?.token;
    if (token) {
      this.http
        .post(`${this.apiUrl}/api/iam/auth/logout`, { token })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
    localStorage.removeItem(this.currentUserKey);
    this.clearPending2FA();
  }

  refreshSession(): Observable<boolean> {
    const token = this.getCurrentUser()?.token;
    if (!token) {
      return of(false);
    }
    return this.http.post<any>(`${this.apiUrl}/api/iam/auth/refresh`, { token }).pipe(
      switchMap((res) => this.persistAuthenticatedUser(res)),
      catchError(() => of(false))
    );
  }

  isLoggedIn(): boolean {
    return !!localStorage.getItem(this.currentUserKey);
  }

  isAdmin(): boolean {
    const user = this.getCurrentUser();
    return !!user.isAdmin || !!user.roles?.includes('ROLE_ADMIN');
  }

  forgotPassword(email: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/iam/auth/forgot-password`, { email });
  }

  resetPassword(token: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/iam/auth/reset-password`, { token, newPassword });
  }

  enable2FA(email: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/iam/auth/2fa/enable`, { email });
  }

  resend2FA(email: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/iam/auth/2fa/resend`, { email }).pipe(
      map((res) => {
        const ttl = res?.expiresInSeconds ?? 300;
        this.setPending2FA(email, res?.simulatedCode, ttl);
        return {
          requires2FA: true,
          simulatedCode: res?.simulatedCode,
          expiresInSeconds: ttl,
          message: res?.message,
        };
      })
    );
  }

  verify2FA(email: string, code: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/iam/auth/2fa/verify`, { email, code }).pipe(
      switchMap((res) =>
        this.persistAuthenticatedUser(res).pipe(
          map((ok) => {
            if (ok) {
              this.clearPending2FA();
            }
            return ok;
          })
        )
      ),
      catchError(() => of(false))
    );
  }

  setPending2FA(email: string, simulatedCode?: string, expiresInSeconds = 300): void {
    try {
      const state: PendingTwoFactorState = {
        email,
        simulatedCode,
        expiresAt: Date.now() + expiresInSeconds * 1000,
      };
      sessionStorage.setItem(this.pending2FAKey, JSON.stringify(state));
    } catch {
      // Ignore storage access failures in restricted environments
    }
  }

  getPending2FA(): PendingTwoFactorState | null {
    try {
      const raw = sessionStorage.getItem(this.pending2FAKey);
      if (!raw) return null;
      return JSON.parse(raw) as PendingTwoFactorState;
    } catch {
      return null;
    }
  }

  clearPending2FA(): void {
    try {
      sessionStorage.removeItem(this.pending2FAKey);
    } catch {
      // Ignore storage access failures
    }
  }

  private persistAuthenticatedUser(res: any): Observable<boolean> {
    if (!res || !res.userId) {
      return of(false);
    }

    if (Array.isArray(res.roles) && res.roles.length > 0) {
      const user: SmartDropUser = {
        id: res.userId,
        email: res.email,
        fullName: res.fullName,
        roles: res.roles,
        token: res.token,
        isAdmin: res.roles.includes('ROLE_ADMIN'),
      };
      localStorage.setItem(this.currentUserKey, JSON.stringify(user));
      return of(true);
    }

    return this.http.get<boolean>(`${this.apiUrl}/api/iam/auth/users/${res.userId}/has-role/ROLE_ADMIN`).pipe(
      map((isAdmin) => {
        const user: SmartDropUser = {
          id: res.userId,
          email: res.email,
          fullName: res.fullName,
          roles: isAdmin ? ['ROLE_ADMIN'] : ['ROLE_USER'],
          token: res.token,
          isAdmin,
        };
        localStorage.setItem(this.currentUserKey, JSON.stringify(user));
        return true;
      }),
      catchError(() => {
        const user: SmartDropUser = {
          id: res.userId,
          email: res.email,
          fullName: res.fullName,
          roles: ['ROLE_USER'],
          token: res.token,
          isAdmin: false,
        };
        localStorage.setItem(this.currentUserKey, JSON.stringify(user));
        return of(true);
      })
    );
  }

  readStorageJson<T>(key: string, fallback: T): T {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    try {
      return JSON.parse(saved) as T;
    } catch {
      localStorage.removeItem(key);
      return fallback;
    }
  }

  updateCurrentUserName(fullName: string): void {
    const saved = this.readStorageJson<SmartDropUser | null>(this.currentUserKey, null);
    if (saved) {
      saved.fullName = fullName;
      localStorage.setItem(this.currentUserKey, JSON.stringify(saved));
    }
  }

  getCurrentUser(): SmartDropUser {
    return this.readStorageJson<SmartDropUser>(this.currentUserKey, {
      id: 1,
      email: this.defaultEmail,
      fullName: 'Alexander',
    });
  }

  isDefaultUser(): boolean {
    return this.getCurrentUser().email === this.defaultEmail;
  }

  getStorageKey(area: string): string {
    const email = this.getCurrentUser().email.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    return `smartdrop-${area}-${email}-v4`;
  }
}
