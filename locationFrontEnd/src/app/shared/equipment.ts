export const EQUIPMENTS = [
  { name: 'Climatisation', icon: '❄️' }, { name: 'GPS', icon: '🧭' }, { name: 'Bluetooth', icon: '🎧' },
  { name: 'Apple CarPlay', icon: '📱' }, { name: 'Android Auto', icon: '🤖' }, { name: 'Caméra de recul', icon: '📷' },
  { name: 'Radar de recul', icon: '📡' }, { name: 'Régulateur de vitesse', icon: '⏱️' }, { name: 'Toit ouvrant', icon: '🌤️' },
  { name: 'Sièges chauffants', icon: '🔥' }, { name: 'Prise USB', icon: '🔌' }, { name: 'Siège bébé', icon: '👶' }, { name: 'Attelage', icon: '🔗' }
];
export const FUELS = ['Essence', 'Diesel', 'Hybride', 'Électrique'];
export const FUEL_ICON: Record<string, string> = { Essence: '⛽', Diesel: '🛢️', Hybride: '🔋', 'Électrique': '⚡' };
export const iconOf = (name: string) => EQUIPMENTS.find(e => e.name === name)?.icon ?? '✔️';
/** "500 €", "0 €" or "—" */
export const fr = (v: number | null | undefined) => v === null || v === undefined ? '—' : `${v} €`;