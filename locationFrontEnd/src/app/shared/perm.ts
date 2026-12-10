import { User } from '../models/user';
export function can(user: User | null | undefined, perm?: string): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return user.role === 'staff' && !!perm && (user.permissions ?? []).includes(perm);
}
export const isBackOffice = (u: User | null | undefined) => u?.role === 'admin' || u?.role === 'staff';

export const PERMS = [
  { key: 'MANAGE_RESERVATIONS', icon: '📅', label: 'Réservations et clients', desc: 'Accepter, annuler, prolonger, voir les dossiers et documents' },
  { key: 'MANAGE_CONTRACTS', icon: '📄', label: 'Contrats', desc: 'Voir et envoyer les contrats signés' },
  { key: 'MANAGE_CARS', icon: '🚗', label: 'Voitures et options', desc: 'Ajouter ou modifier les voitures, fiches, assurances' },
  { key: 'MANAGE_MAINTENANCE', icon: '🔧', label: 'Dépenses et entretien', desc: 'Saisir les dépenses, suivre les entretiens' },
  { key: 'MANAGE_PAYMENTS', icon: '💳', label: 'Paiements et impayés', desc: 'Encaisser, solder, relancer les clients' },
  { key: 'VIEW_FINANCES', icon: '📈', label: 'Chiffres financiers', desc: 'Voir le chiffre d’affaires, les dépenses et le bénéfice' },
  { key: 'MANAGE_MESSAGES', icon: '💬', label: 'Messages', desc: 'Lire et répondre aux messages du site' }
];