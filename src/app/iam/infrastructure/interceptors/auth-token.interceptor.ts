import { HttpInterceptorFn } from '@angular/common/http';
import { AZURE_VM_HOST, MONOLITH_API_URL } from '../../../shared/interceptors/microservice-routing.interceptor';

const CURRENT_USER_KEY = 'smartdrop-current-user-v2';

const PUBLIC_AUTH_PATHS = [
  '/api/iam/auth/login',
  '/api/iam/auth/register',
  '/api/iam/auth/forgot-password',
  '/api/iam/auth/reset-password',
  '/api/iam/auth/2fa/verify',
  '/api/iam/auth/2fa/resend',
];

function readStoredToken(): string | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.token === 'string' && parsed.token.trim().length > 0
      ? parsed.token.trim()
      : null;
  } catch {
    return null;
  }
}

function isApiRequest(url: string): boolean {
  return (
    url.startsWith('/api/') ||
    url.startsWith(MONOLITH_API_URL) ||
    url.startsWith(AZURE_VM_HOST)
  );
}

/**
 * Attaches the authenticated JWT as an Authorization Bearer header on outgoing SmartDrop API calls.
 */
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url) || PUBLIC_AUTH_PATHS.some((path) => req.url.includes(path))) {
    return next(req);
  }

  if (req.headers.has('Authorization')) {
    return next(req);
  }

  const token = readStoredToken();
  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    })
  );
};
