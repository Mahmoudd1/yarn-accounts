import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, of } from 'rxjs';
import { AuthService } from './auth.service';

/** Keeps every page behind a login, checking with the server on a cold start. */
export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const redirect = () =>
    router.createUrlTree(['/login'], { queryParams: { redirectTo: state.url } });

  if (authService.isSignedIn()) {
    return of(true);
  }

  // On a page load the signal is still empty even when a valid cookie exists,
  // so ask the server before turning anyone away.
  return authService.restoreSession().pipe(map((user) => (user ? true : redirect())));
};
