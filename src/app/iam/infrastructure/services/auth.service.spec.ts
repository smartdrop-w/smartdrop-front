import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should return default user and clear storage when stored user JSON is corrupted', () => {
    localStorage.setItem('smartdrop-current-user-v2', '{bad-json');

    const user = service.getCurrentUser();

    expect(user.id).toBe(1);
    expect(user.email).toBe('smartdrop@gmail.com');
    expect(localStorage.getItem('smartdrop-current-user-v2')).toBeNull();
  });

  it('should return fallback and clear key on corrupted settings JSON', () => {
    localStorage.setItem('broken-key', 'not-json');

    const parsed = service.readStorageJson('broken-key', { ok: true });

    expect(parsed).toEqual({ ok: true });
    expect(localStorage.getItem('broken-key')).toBeNull();
  });

  it('should persist token and admin role directly from login response', () => {
    let result: any;
    service.login('admin@smartdrop.io', 'SmartDrop2026!').subscribe((res) => (result = res));

    const req = httpMock.expectOne(`${service.apiUrl}/api/iam/auth/login`);
    req.flush({
      userId: 3,
      email: 'admin@smartdrop.io',
      fullName: 'Admin Ops',
      token: 'jwt-abc',
      roles: ['ROLE_ADMIN'],
    });

    expect(result).toBe(true);
    expect(service.isAdmin()).toBe(true);
    expect(service.getCurrentUser().token).toBe('jwt-abc');
  });

  it('should store pending 2FA OTP code in sessionStorage on resend2FA', () => {
    let response: any;
    service.resend2FA('demo@smartdrop.io').subscribe((res) => (response = res));

    const req = httpMock.expectOne(`${service.apiUrl}/api/iam/auth/2fa/resend`);
    req.flush({ requires2FA: true, simulatedCode: '654321', expiresInSeconds: 300 });

    expect(response.simulatedCode).toBe('654321');
    expect(service.getPending2FA()?.simulatedCode).toBe('654321');
  });
});
