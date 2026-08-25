import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

const XSRF_COOKIE = 'XSRF-TOKEN';
const XSRF_HEADER = 'X-XSRF-TOKEN';
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * True for calls to our own API. In development that is an absolute origin; in
 * production the app is served by the backend, so API calls are relative.
 */
function isApiRequest(url: string): boolean {
  return environment.apiUrl ? url.startsWith(environment.apiUrl) : url.startsWith('/api');
}

function readCookie(name: string): string | null {
  // Cookies are scoped by host and ignore the port, so a token set by the API
  // on :8080 is readable by the dev server on :4200.
  const match = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

/**
 * Sends the session cookie with every API call, echoes the CSRF token back on
 * state-changing requests, and bounces to the login page when the session ends.
 *
 * Angular's built-in XSRF support only covers relative URLs, and this app calls
 * the API on an absolute origin, so the header is attached here by hand.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!isApiRequest(request.url)) {
    return next(request);
  }

  let apiRequest = request.clone({ withCredentials: true });

  if (!SAFE_METHODS.includes(request.method.toUpperCase())) {
    const token = readCookie(XSRF_COOKIE);
    if (token) {
      apiRequest = apiRequest.clone({ setHeaders: { [XSRF_HEADER]: token } });
    }
  }

  return next(apiRequest).pipe(
    catchError((error: unknown) => {
      const isSessionCheck = request.url.endsWith('/auth/me');
      const isLogin = request.url.endsWith('/auth/login');
      if (error instanceof HttpErrorResponse && error.status === 401 && !isSessionCheck && !isLogin) {
        authService.clear();
        router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
