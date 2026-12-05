// Reuse the address the browser used: localhost on the PC, the PC's IP on the phone
const host = typeof location !== 'undefined' ? location.hostname : 'localhost';

export const environment = {
  production: false,
  mobile: false,
  apiUrl: `http://${host}:8080/api`,
  webUrl: `http://${host}:4200`
};