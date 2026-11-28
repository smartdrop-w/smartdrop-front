import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AdminOverviewComponent } from './admin-overview.component';
import { AuthService } from '../../iam/infrastructure/services/auth.service';

describe('AdminOverviewComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('smartdrop-current-user-v2', JSON.stringify({
      id: 3,
      email: 'admin@smartdrop.io',
      fullName: 'Admin Ops',
      isAdmin: true,
      roles: ['ROLE_ADMIN'],
      token: 'jwt-demo-token',
    }));

    await TestBed.configureTestingModule({
      imports: [AdminOverviewComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should load KPIs and validate JWT tokens', () => {
    const fixture = TestBed.createComponent(AdminOverviewComponent);
    const component = fixture.componentInstance;
    const authService = TestBed.inject(AuthService);
    fixture.detectChanges();

    httpMock.match(() => true).forEach((req) => req.flush([]));

    component.tokenToValidate = 'jwt-demo-token';
    component.validateJwt();

    const validateReq = httpMock.expectOne(`${authService.apiUrl}/api/iam/auth/validate-token`);
    validateReq.flush({
      valid: true,
      userId: 3,
      username: 'admin@smartdrop.io',
      roles: ['ROLE_ADMIN'],
      message: 'Token valid',
    });

    expect(component.jwtValidationResult?.valid).toBe(true);
    expect(component.jwtValidationResult?.roles).toEqual(['ROLE_ADMIN']);
  });
});
