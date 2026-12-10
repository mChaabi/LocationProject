export const CATS: Record<string, { icon: string; label: string }> = {
  VIDANGE: { icon: '🛢️', label: 'Vidange' }, FILTRES: { icon: '🧪', label: 'Filtres' }, PNEUS: { icon: '🛞', label: 'Pneus' },
  ASSURANCE: { icon: '🛡️', label: 'Assurance' }, VISITE_TECHNIQUE: { icon: '🔧', label: 'Visite technique' }, REPARATION: { icon: '🛠️', label: 'Réparation' },
  LAVAGE: { icon: '🧽', label: 'Lavage' }, CARBURANT: { icon: '⛽', label: 'Carburant' }, CREDIT: { icon: '🏦', label: 'Crédit' }, AUTRE: { icon: '📦', label: 'Autre' }
};
export const CAT_KEYS = Object.keys(CATS);