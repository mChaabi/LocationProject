export function apiError(e: any, fallback = 'Une erreur est survenue'): string {
  if (e?.status === 0) return 'Le serveur ne répond pas : vérifiez que le backend est démarré.';
  const b = e?.error;
  if (typeof b === 'string' && b) return b;
  if (b && typeof b === 'object') {
    const v = Object.values(b).filter(x => typeof x === 'string') as string[];
    if (v.length) return v.join(' · ');
  }
  return `${fallback} (code ${e?.status})`;
}