export const SLOTS = [
  { key: 'front', label: 'Avant', icon: '🚘', hint: 'Face avant, pare-chocs, phares' },
  { key: 'rear', label: 'Arrière', icon: '🔙', hint: 'Coffre, pare-chocs arrière' },
  { key: 'left', label: 'Côté gauche', icon: '◀️', hint: 'Portières, ailes, jantes' },
  { key: 'right', label: 'Côté droit', icon: '▶️', hint: 'Portières, ailes, jantes' },
  { key: 'interior', label: 'Intérieur', icon: '💺', hint: 'Sièges, propreté' },
  { key: 'dashboard', label: 'Tableau de bord', icon: '🧭', hint: 'Compteur et jauge visibles' }
] as const;

export const ZONES = [
  { key: 'front', label: 'Avant' }, { key: 'rear', label: 'Arrière' }, { key: 'left', label: 'Côté gauche' },
  { key: 'right', label: 'Côté droit' }, { key: 'roof', label: 'Toit' }, { key: 'wheels', label: 'Jantes' },
  { key: 'interior', label: 'Intérieur' }
] as const;

export const SEVERITIES = [
  { key: 'LIGHT', label: 'Léger' }, { key: 'MEDIUM', label: 'Moyen' }, { key: 'HIGH', label: 'Important' }
] as const;

export const zoneLabel = (k: string) => ZONES.find(z => z.key === k)?.label ?? k;
export const sevLabel = (k: string) => SEVERITIES.find(s => s.key === k)?.label ?? k;