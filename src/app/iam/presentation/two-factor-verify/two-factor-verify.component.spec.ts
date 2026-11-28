import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TwoFactorVerifyComponent } from './two-factor-verify.component';
import { AuthService } from '../../infrastructure/services/auth.service';

describe('TwoFactorVerifyComponent', () => {
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [TwoFactorVerifyComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('should display simulated OTP from sessionStorage and auto-fill on useSimulatedCode', () => {
    authService.setPending2FA('tilin@gmail.com', '482910', 300);

    const fixture = TestBed.createComponent(TwoFactorVerifyComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.simulatedCode).toBe('482910');
    expect(component.remainingSeconds).toBeGreaterThan(0);

    component.useSimulatedCode();
    expect(component.code).toBe('482910');

    component.resendCode();
    const resendReq = httpMock.expectOne(`${authService.apiUrl}/api/iam/auth/2fa/resend`);
    resendReq.flush({ requires2FA: true, simulatedCode: '991122', expiresInSeconds: 300 });
    expect(component.simulatedCode).toBe('991122');

    component.ngOnDestroy();
  });
});
