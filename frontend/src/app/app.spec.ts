import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { loadTestTranslations, provideTestTranslate } from './testing/translate-testing';
import { of } from 'rxjs';
import { App } from './app';
import { AuthService } from './auth/auth.service';
import { routes } from './app.routes';

/** The shell only renders the nav for a signed-in user. */
const SIGNED_IN_AUTH = {
  isSignedIn: () => true,
  currentUser: () => ({ username: 'alpha', displayName: 'Alpha Tester' }),
  sessionResolved: () => true,
  restoreSession: () => of({ username: 'alpha', displayName: 'Alpha Tester' }),
  logout: () => of(undefined),
  clear: () => undefined,
};


describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
        provideTestTranslate(),
        { provide: AuthService, useValue: SIGNED_IN_AUTH },
      ],
    })
      .compileComponents();

    loadTestTranslations(TestBed.inject(TranslateService));
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the suppliers nav link', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const navLinks = Array.from(compiled.querySelectorAll('nav a')).map((a) => a.textContent?.trim());
    expect(navLinks).toContain('Suppliers');
  });

  it('keeps every section reachable from the nav', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const hrefs = Array.from(compiled.querySelectorAll('nav a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      '/',
      '/suppliers',
      '/yarn-types',
      '/purchases',
      '/payments',
      '/refunds',
      '/analysis',
    ]);
  });
});
