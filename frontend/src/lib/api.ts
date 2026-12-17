// Base URL du backend FastAPI.
// En développement : vide → les requêtes relatives passent par le proxy Vite.
// En production (Firebase Hosting) : VITE_API_BASE_URL doit pointer vers le backend HTTPS.
const rawBase = import.meta.env.VITE_API_BASE_URL ?? '';
export const API_BASE = rawBase.replace(/\/+$/, '');

/** Transforme un chemin d'API relatif en URL absolue si VITE_API_BASE_URL est défini. */
export function apiUrl(path: string): string {
  if (!API_BASE || !path.startsWith('/')) return path;
  return `${API_BASE}${path}`;
}
