// The page and the API run on the same machine: reuse the address the browser used.
const host = typeof location !== 'undefined' ? location.hostname : 'localhost';

export const environment = {
  production: false,
  mobile: false,
  apiUrl: `http://${host}:8080/api`,
  webUrl: `http://${host}:4200`
};