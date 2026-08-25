import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export type AppLanguage = 'en' | 'ar';

export const DEFAULT_LANGUAGE: AppLanguage = 'en';
export const AVAILABLE_LANGUAGES: readonly AppLanguage[] = ['en', 'ar'];
const STORAGE_KEY = 'app.language';

/**
 * Owns the active UI language: what ngx-translate serves, what is persisted,
 * and the document direction.
 *
 * The `dir` set here is the overall layout direction (nav, tables, page flow).
 * It is deliberately separate from the `dir="auto"` on individual text fields,
 * which keeps resolving per value so an Arabic supplier name reads correctly
 * even while the UI is in English, and vice versa.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  private readonly language = signal<AppLanguage>(DEFAULT_LANGUAGE);

  /** The language currently in use. */
  readonly current = this.language.asReadonly();

  constructor() {
    this.translate.addLangs([...AVAILABLE_LANGUAGES]);
    this.use(this.stored() ?? DEFAULT_LANGUAGE);
  }

  use(language: AppLanguage): void {
    this.language.set(language);
    this.translate.use(language);
    this.persist(language);
    this.applyDocumentDirection(language);
  }

  isRightToLeft(): boolean {
    return this.language() === 'ar';
  }

  private applyDocumentDirection(language: AppLanguage): void {
    const root = this.document.documentElement;
    root.setAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
    root.setAttribute('lang', language);
  }

  private stored(): AppLanguage | null {
    // localStorage can throw (private mode, disabled site data) -- a missing
    // preference is not an error, it just means the default applies.
    try {
      const value = this.document.defaultView?.localStorage.getItem(STORAGE_KEY);
      return AVAILABLE_LANGUAGES.includes(value as AppLanguage) ? (value as AppLanguage) : null;
    } catch {
      return null;
    }
  }

  private persist(language: AppLanguage): void {
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Preference simply will not survive a reload; not worth surfacing.
    }
  }
}
