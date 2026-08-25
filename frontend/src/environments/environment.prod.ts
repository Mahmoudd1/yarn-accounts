/**
 * Production: the built app is served by the backend itself, so the API is on
 * the same origin. An empty base makes every call relative ("/api/..."), which
 * means no CORS, no SameSite cookie problems, and no rebuild when the domain
 * changes.
 */
export const environment = {
  production: true,
  apiUrl: '',
};
