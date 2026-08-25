/**
 * Development: the Angular dev server on :4200 talks to the API on :8080, so
 * calls need the absolute origin and the backend must allow it via CORS.
 */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080',
};
