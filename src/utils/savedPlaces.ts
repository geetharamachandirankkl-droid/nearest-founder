import type { NormalizedPlace, SavedPlaceEntry } from '../types/places';

const STORAGE_KEY = 'nearest_founder_saved_osm_v1';

export function loadSavedPlaces(): SavedPlaceEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedPlaceEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.savedAt === 'number' &&
        Boolean(item.snapshot) &&
        typeof item.snapshot.displayName === 'string' &&
        typeof item.snapshot.location?.lat === 'number' &&
        typeof item.snapshot.location?.lng === 'number'
    );
  } catch {
    return [];
  }
}

export function persistSavedPlaces(entries: SavedPlaceEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function toggleSavedPlace(
  current: SavedPlaceEntry[],
  place: NormalizedPlace
): SavedPlaceEntry[] {
  const exists = current.some((r) => r.id === place.id);
  const next = exists
    ? current.filter((r) => r.id !== place.id)
    : [
        {
          id: place.id,
          category: place.category,
          savedAt: Date.now(),
          snapshot: place,
        },
        ...current,
      ];
  persistSavedPlaces(next);
  return next;
}
