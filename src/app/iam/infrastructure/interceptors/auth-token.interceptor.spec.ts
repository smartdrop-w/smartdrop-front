import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authTokenInterceptor } from './auth-token.interceptor';

describe('authTokenInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should attach Bearer JWT header to protected API requests', () => {
    localStorage.setItem(
      'smartdrop-current-user-v2',
      JSON.stringify({ id: 3, email: 'admin@smartdrop.io', token: 'jwt-secret-123' })
    );

    http.get('https://smartdrop-backend.onrender.com/api/iam/auth/users').subscribe();

    const req = httpMock.expectOne('https://smartdrop-backend.onrender.com/api/iam/auth/users');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-secret-123');
    req.flush([]);
  });

  it('should not attach Authorization header on public login route', () => {
    localStorage.setItem(
      'smartdrop-current-user-v2',
      JSON.stringify({ id: 3, email: 'admin@smartdrop.io', token: 'jwt-secret-123' })
    );

    http.post('https://smartdrop-backend.onrender.com/api/iam/auth/login', {}).subscribe();

    const req = httpMock.expectOne('https://smartdrop-backend.onrender.com/api/iam/auth/login');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });
});
