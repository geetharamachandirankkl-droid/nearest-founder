import type { LatLngLiteral } from '../types/places';

export function calculateDistanceMeters(
  a: LatLngLiteral,
  b: LatLngLiteral
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) {
    return `${Math.round(meters / 10) * 10} m`;
  }
  const km = meters / 1000;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

const DAY_INDEX: Record<string, number> = {
  Su: 0,
  Mo: 1,
  Tu: 2,
  We: 3,
  Th: 4,
  Fr: 5,
  Sa: 6,
};

function expandDays(dayExpr: string): number[] {
  const cleaned = dayExpr.trim().replace(/\bdaily\b/i, 'Mo-Su');
  const result: number[] = [];
  const parts = cleaned.split(',');
  for (const part of parts) {
    const range = part.trim().split('-');
    if (range.length === 1) {
      const idx = DAY_INDEX[range[0]];
      if (idx !== undefined) result.push(idx);
    } else if (range.length === 2) {
      const start = DAY_INDEX[range[0]];
      const end = DAY_INDEX[range[1]];
      if (start !== undefined && end !== undefined) {
        let cur = start;
        for (let i = 0; i < 7; i++) {
          result.push(cur);
          if (cur === end) break;
          cur = (cur + 1) % 7;
        }
      }
    }
  }
  return result;
}

function parseTimeToMinutes(hhmm: string): number | null {
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 24 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Lightweight parser for common OpenStreetMap `opening_hours` strings.
 * Returns `true`/`false` when confidently parsed, or `undefined` otherwise.
 */
export function isOpenFromOsmHours(raw?: string): boolean | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed === '24/7' || /^24\s*hours$/i.test(trimmed)) return true;

  const now = new Date();
  const today = now.getDay();
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const rules = trimmed.split(';').map((r) => r.trim()).filter(Boolean);
  let matchedAny = false;
  let openMatch = false;

  for (const rule of rules) {
    // Pattern: optional days followed by time ranges or "off"/"closed"
    const match = rule.match(
      /^(?:([A-Za-z,\-\s]+?)\s+)?(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}(?:\s*,\s*\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})*|off|closed)$/i
    );
    if (!match) continue;

    const daysPart = match[1]?.trim();
    const timesPart = match[2].trim();
    const days = daysPart ? expandDays(daysPart) : [0, 1, 2, 3, 4, 5, 6];
    if (days.length === 0) continue;

    if (!days.includes(today)) continue;
    matchedAny = true;

    if (/^(off|closed)$/i.test(timesPart)) {
      openMatch = false;
      continue;
    }

    const ranges = timesPart.split(',');
    for (const r of ranges) {
      const [startStr, endStr] = r.split('-');
      const start = parseTimeToMinutes(startStr);
      const end = parseTimeToMinutes(endStr);
      if (start === null || end === null) continue;
      if (end > start) {
        if (currentMins >= start && currentMins < end) {
          openMatch = true;
        }
      } else {
        // Overnight span, e.g., 18:00-02:00
        if (currentMins >= start || currentMins < end) {
          openMatch = true;
        }
      }
    }
  }

  return matchedAny ? openMatch : undefined;
}

export function formatOsmTagLabel(raw?: string): string | undefined {
  if (!raw) return undefined;
  return raw
    .split(/[;_]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(', ');
}
