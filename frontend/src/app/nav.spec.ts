import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { App } from './app';
import { AuthService } from './auth/auth.service';
import { LanguageService } from './core/language.service';
import { loadTestTranslations, provideTestTranslate } from './testing/translate-testing';

@Component({ template: '' })
class StubPage {}

/** The shell only renders the nav for a signed-in user. */
const SIGNED_IN_AUTH = {
  isSignedIn: () => true,
  currentUser: () => ({ username: 'alpha', displayName: 'Alpha Tester' }),
  sessionResolved: () => true,
  restoreSession: () => of({ username: 'alpha', displayName: 'Alpha Tester' }),
  logout: () => of(undefined),
  clear: () => undefined,
};


/** Same paths as the real router, with stub pages so navigation stays cheap. */
const NAV_ROUTES = [
  { path: '', pathMatch: 'full' as const, component: StubPage },
  { path: 'suppliers', component: StubPage },
  { path: 'suppliers/:id/history', component: StubPage },
  { path: 'yarn-types', component: StubPage },
  { path: 'purchases', component: StubPage },
  { path: 'payments', component: StubPage },
  { path: 'refunds', component: StubPage },
];

async function setup() {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter(NAV_ROUTES),
      provideTestTranslate(),
      { provide: AuthService, useValue: SIGNED_IN_AUTH },
    ],
  }).compileComponents();

  loadTestTranslations(TestBed.inject(TranslateService));
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  return fixture;
}

function links(fixture: Awaited<ReturnType<typeof setup>>): HTMLAnchorElement[] {
  return Array.from(fixture.nativeElement.querySelectorAll('nav a'));
}

function activeLabels(fixture: Awaited<ReturnType<typeof setup>>): string[] {
  return links(fixture)
    .filter((link) => link.classList.contains('active'))
    .map((link) => link.textContent!.trim());
}

describe('Top navigation', () => {
  it('marks the current route and nothing else', async () => {
    const fixture = await setup();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/suppliers');
    fixture.detectChanges();

    expect(activeLabels(fixture)).toEqual(['Suppliers']);
  });

  it('keeps the section highlighted on nested routes', async () => {
    const fixture = await setup();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/suppliers/3/history');
    fixture.detectChanges();

    expect(activeLabels(fixture)).toEqual(['Suppliers']);
  });

  it('treats the home link as active only on an exact match', async () => {
    const fixture = await setup();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(activeLabels(fixture)).toEqual(['Quick add']);

    // Without exact matching, "/" would stay active on every other page.
    await router.navigateByUrl('/refunds');
    fixture.detectChanges();
    expect(activeLabels(fixture)).toEqual(['Refunds']);
  });

  it('exposes the current page to assistive tech', async () => {
    const fixture = await setup();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/payments');
    fixture.detectChanges();

    const current = links(fixture).filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.length).toBe(1);
    expect(current[0].textContent!.trim()).toBe('Payments');
    expect(fixture.nativeElement.querySelector('nav').getAttribute('aria-label')).toBe(
      'Main navigation',
    );
  });

  it('gives every link a padded hit area rather than bare text', async () => {
    const fixture = await setup();

    for (const link of links(fixture)) {
      const style = getComputedStyle(link);
      expect(style.display).not.toBe('inline');
      expect(parseFloat(style.paddingTop)).toBeGreaterThan(0);
      expect(parseFloat(style.paddingLeft)).toBeGreaterThan(0);
    }
  });

  it('lays the bar out as a flex row with a gap in both directions', async () => {
    const fixture = await setup();
    const language = TestBed.inject(LanguageService);
    const nav: HTMLElement = fixture.nativeElement.querySelector('nav');

    const readLayout = () => {
      const style = getComputedStyle(nav);
      return { display: style.display, gap: style.gap, wrap: style.flexWrap };
    };

    const ltr = readLayout();
    expect(ltr.display).toBe('flex');
    expect(ltr.wrap).toBe('wrap');
    expect(ltr.gap).not.toBe('normal');

    language.use('ar');
    fixture.detectChanges();

    // Direction is carried by the document, so the same rules mirror rather than
    // needing a separate RTL stylesheet.
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(readLayout()).toEqual(ltr);

    language.use('en');
  });

  it('translates the links without losing the active marker', async () => {
    const fixture = await setup();
    const router = TestBed.inject(Router);
    const language = TestBed.inject(LanguageService);

    await router.navigateByUrl('/refunds');
    fixture.detectChanges();
    expect(activeLabels(fixture)).toEqual(['Refunds']);

    language.use('ar');
    fixture.detectChanges();
    expect(activeLabels(fixture)).toEqual(['المرتجعات']);

    language.use('en');
  });
});
