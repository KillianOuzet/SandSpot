import { Zone } from './zone';

/** Nombre de lettres à taper avant de lancer la recherche (en dessous, trop de résultats). */
export const MIN_QUERY_LENGTH = 2;

/** Texte sans accents ni majuscules : « chatelaillon » trouve « Châtelaillon ». */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Recherche des terrains par nom et par ville, dans les terrains déjà chargés pour la carte.
 * Aucun appel réseau : la liste est déjà en mémoire (éco-conception), et la réponse est
 * instantanée à chaque lettre tapée.
 *
 * - Chaque mot tapé doit apparaître dans le nom ou la ville (« beach aytré » fonctionne).
 * - Tri par pertinence : d'abord les terrains dont le nom ou la ville COMMENCE par la saisie
 *   (« Aytr » → Aytré avant Saint-Aytré-sur-Mer), puis ceux qui la contiennent, puis l'ordre
 *   alphabétique.
 */
export function searchZones(zones: readonly Zone[], query: string, limit = 8): Zone[] {
  const q = normalize(query.trim());
  if (q.length < MIN_QUERY_LENGTH) return [];
  const words = q.split(/\s+/);

  return zones
    .map((zone) => {
      const name = normalize(zone.name);
      const city = normalize(zone.city ?? '');
      const haystack = `${name} ${city}`;
      if (!words.every((w) => haystack.includes(w))) return null;
      const startsWith = name.startsWith(q) || city.startsWith(q);
      const wordStart = haystack.split(/[\s'-]+/).some((part) => part.startsWith(words[0]));
      const score = startsWith ? 0 : wordStart ? 1 : 2;
      return { zone, score };
    })
    .filter((r): r is { zone: Zone; score: number } => r !== null)
    .sort((a, b) => a.score - b.score || a.zone.name.localeCompare(b.zone.name, 'fr'))
    .slice(0, limit)
    .map((r) => r.zone);
}
