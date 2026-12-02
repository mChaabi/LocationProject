import { environment } from '../../environments/environment';

const PREFIX = '/media/';

export function toAbsolute(u?: string | null): string | undefined {
  if (!u) return undefined;
  return u.startsWith(PREFIX) ? environment.apiUrl + u : u;
}
export function toRelative(u?: string | null): string | undefined {
  if (!u) return undefined;
  const base = environment.apiUrl + PREFIX;
  return u.startsWith(base) ? u.slice(environment.apiUrl.length) : u;
}