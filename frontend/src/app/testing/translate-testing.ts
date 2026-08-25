import { Provider } from '@angular/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import ar from '../../../public/assets/i18n/ar.json';
import en from '../../../public/assets/i18n/en.json';

/**
 * Wires the real translation files into a test, so specs assert against the
 * strings users actually see and a missing key shows up as a failure.
 */
export function provideTestTranslate(): Provider[] {
  return provideTranslateService({ lang: 'en', fallbackLang: 'en' });
}

export function loadTestTranslations(translate: TranslateService, lang: 'en' | 'ar' = 'en'): void {
  translate.setTranslation('en', en);
  translate.setTranslation('ar', ar);
  translate.use(lang);
}
