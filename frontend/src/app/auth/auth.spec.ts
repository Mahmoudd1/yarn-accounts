import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Component } from '@angular/core';
import { vi } from 'vitest';
import { loadTestTranslations, provideTestTranslate } from '../testing/translate-testing';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { Login } from './login/login';

const API = 'http://localhost:8080/api';
const USER = { username: 'alpha', displayName: 'Alpha Tester' };

@Component({ template: '' })
class StubPage {}

function configure() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'login', component: StubPage },
        { path: 'suppliers', component: StubPage },
      ]),
      provideTestTranslate(),
    ],
  });
  loadTestTranslations(TestBed.inject(TranslateService));
}

describe('AuthService', () => {
  beforeEach(configure);

  it('starts signed out', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.currentUser()).toBeNull();
  });

  it('records the user after a successful login', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    auth.login({ username: 'alpha', password: 'test-password' }).subscribe();
    const request = http.expectOne(`${API}/auth/login`);
    expect(request.request.body).toEqual({ username: 'alpha', password: 'test-password' });
    request.flush(USER);

    expect(auth.isSignedIn()).toBe(true);
    expect(auth.currentUser()).toEqual(USER);
    http.verify();
  });

  it('stays signed out when the credentials are rejected', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    let failed = false;
    auth.login({ username: 'alpha', password: 'wrong' }).subscribe({ error: () => (failed = true) });
    http.expectOne(`${API}/auth/login`).flush(
      { error: 'Invalid username or password' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(failed).toBe(true);
    expect(auth.isSignedIn()).toBe(false);
    http.verify();
  });

  it('restores a session from the server cookie, and treats 401 as signed out', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    auth.restoreSession().subscribe();
    http.expectOne(`${API}/auth/me`).flush(USER);
    expect(auth.isSignedIn()).toBe(true);

    auth.clear();
    auth.restoreSession().subscribe();
    http.expectOne(`${API}/auth/me`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.isSignedIn()).toBe(false);
    http.verify();
  });

  it('clears the user on logout', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    auth.login({ username: 'alpha', password: 'test-password' }).subscribe();
    http.expectOne(`${API}/auth/login`).flush(USER);

    auth.logout().subscribe();
    http.expectOne(`${API}/auth/logout`).flush(null);

    expect(auth.isSignedIn()).toBe(false);
    http.verify();
  });
});

describe('authInterceptor', () => {
  beforeEach(() => {
    configure();
    document.cookie = 'XSRF-TOKEN=token-123';
  });

  it('sends credentials on API requests so the session cookie travels', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    auth.restoreSession().subscribe();
    expect(http.expectOne(`${API}/auth/me`).request.withCredentials).toBe(true);
    http.verify();
  });

  it('echoes the CSRF cookie back on state-changing requests only', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    auth.login({ username: 'a', password: 'b' }).subscribe({ error: () => undefined });
    const post = http.expectOne(`${API}/auth/login`);
    expect(post.request.headers.get('X-XSRF-TOKEN')).toBe('token-123');
    post.flush(USER);

    auth.restoreSession().subscribe();
    const get = http.expectOne(`${API}/auth/me`);
    // Safe methods do not need the token; sending it anyway would be noise.
    expect(get.request.headers.get('X-XSRF-TOKEN')).toBeNull();
    get.flush(USER);
    http.verify();
  });

  it('redirects to the login page when the session expires mid-use', async () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate');

    auth.login({ username: 'a', password: 'b' }).subscribe();
    http.expectOne(`${API}/auth/login`).flush(USER);
    expect(auth.isSignedIn()).toBe(true);

    TestBed.inject(HttpTestingController);
    const client = TestBed.inject(AuthService)['http'];
    client.get(`${API}/suppliers`).subscribe({ error: () => undefined });
    http.expectOne(`${API}/suppliers`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isSignedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
    http.verify();
  });

  it('does not redirect when the session check itself returns 401', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate');

    auth.restoreSession().subscribe();
    http.expectOne(`${API}/auth/me`).flush({}, { status: 401, statusText: 'Unauthorized' });

    // The login page performs this check; redirecting here would loop.
    expect(navigate).not.toHaveBeenCalled();
    http.verify();
  });
});

describe('Login page', () => {
  beforeEach(configure);

  it('blocks submit until both fields are filled', () => {
    const fixture = TestBed.createComponent(Login);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/auth/me`).flush({}, { status: 401, statusText: 'Unauthorized' });

    fixture.componentInstance.submit();
    http.expectNone(`${API}/auth/login`);
    expect(fixture.componentInstance['form'].invalid).toBe(true);
    http.verify();
  });

  it('shows the server message and clears the password after a failure', () => {
    const fixture = TestBed.createComponent(Login);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/auth/me`).flush({}, { status: 401, statusText: 'Unauthorized' });

    fixture.componentInstance['form'].setValue({ username: 'alpha', password: 'wrong' });
    fixture.componentInstance.submit();
    http.expectOne(`${API}/auth/login`).flush(
      { error: 'Invalid username or password' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error').textContent).toContain(
      'Invalid username or password',
    );
    // The username is kept so it does not have to be retyped; the password is not.
    expect(fixture.componentInstance['form'].controls.username.value).toBe('alpha');
    expect(fixture.componentInstance['form'].controls.password.value).toBe('');
    http.verify();
  });

  it('never puts the password in the URL or the DOM as readable text', () => {
    const fixture = TestBed.createComponent(Login);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/auth/me`).flush({}, { status: 401, statusText: 'Unauthorized' });

    const password: HTMLInputElement = fixture.nativeElement.querySelector('#password');
    expect(password.type).toBe('password');
    expect(fixture.nativeElement.querySelector('form').getAttribute('method')).toBeNull();
    http.verify();
  });

  it('translates the page', () => {
    const fixture = TestBed.createComponent(Login);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/auth/me`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(fixture.nativeElement.querySelector('h1').textContent.trim()).toBe('Sign in');

    TestBed.inject(TranslateService).use('ar');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent.trim()).toBe('تسجيل الدخول');
    http.verify();
  });
});
