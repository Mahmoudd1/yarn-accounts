import { HttpErrorResponse } from '@angular/common/http';

/**
 * Pulls the message out of a backend error body ({ "error": "..." } from
 * GlobalExceptionHandler), falling back to the caller's translation key.
 *
 * The result is rendered through the translate pipe: our own keys resolve to
 * the active language, while a server-supplied message passes through
 * unchanged (ngx-translate returns unknown keys verbatim). Server messages are
 * still English -- translating them would mean mapping them to keys backend-side.
 */
export function apiErrorMessage(error: unknown, fallbackKey: string): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error;
    if (typeof body === 'string' && body.trim()) {
      return body;
    }
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      if (typeof record['error'] === 'string') {
        return record['error'];
      }
      // Validation failures come back as { field: message }.
      const messages = Object.values(record).filter((value): value is string => typeof value === 'string');
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }
  }
  return fallbackKey;
}
