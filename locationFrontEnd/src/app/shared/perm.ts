import { User } from '../models/user';
export function can(user: User | null | undefined, perm?: string): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return user.role === 'staff' && !!perm && (user.permissions ?? []).includes(perm);
}
export const isBackOffice = (u: User | null | undefined) => u?.role === 'admin' || u?.role === 'staff';