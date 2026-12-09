const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const money = (v: number | null | undefined) => v == null ? '—' : nf.format(Math.round(v)) + ' €';
export const num = (v: number) => nf.format(Math.round(v));
export const pct = (v: number) => (Math.round(v * 10) / 10).toLocaleString('fr-FR') + ' %';
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fmtDate = (s: string) => new Date(s + 'T00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
export const ago = (s: string) => {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 1) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  if (m < 1440) return `il y a ${Math.round(m / 60)} h`;
  return new Date(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' · ' + new Date(s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};