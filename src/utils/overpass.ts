import type {
  LatLngLiteral,
  NormalizedPlace,
  PlaceCategory,
  RouteStep,
  RouteSummary,
  TravelMode,
} from '../types/places';
import {
  calculateDistanceMeters,
  formatOsmTagLabel,
  isOpenFromOsmHours,
} from './geo';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
];

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

function buildOverpassQuery(
  category: PlaceCategory,
  center: LatLngLiteral,
  radiusMeters: number
): string {
  const { lat, lng } = center;
  const r = Math.min(Math.max(Math.round(radiusMeters), 300), 15000);

  if (category === 'restaurants') {
    return `[out:json][timeout:18];
(
  node["amenity"="restaurant"](around:${r},${lat},${lng});
  way["amenity"="restaurant"](around:${r},${lat},${lng});
);
out center tags 80;`;
  }

  if (category === 'meals') {
    return `[out:json][timeout:18];
(
  node["amenity"~"^(fast_food|cafe|food_court|ice_cream)$"](around:${r},${lat},${lng});
  way["amenity"~"^(fast_food|cafe|food_court|ice_cream)$"](around:${r},${lat},${lng});
  node["shop"="bakery"](around:${r},${lat},${lng});
  way["shop"="bakery"](around:${r},${lat},${lng});
  node["takeaway"="yes"](around:${r},${lat},${lng});
);
out center tags 80;`;
  }

  return `[out:json][timeout:18];
(
  node["tourism"~"^(hotel|motel|guest_house|hostel|bed_and_breakfast|chalet|apartment)$"](around:${r},${lat},${lng});
  way["tourism"~"^(hotel|motel|guest_house|hostel|bed_and_breakfast|chalet|apartment)$"](around:${r},${lat},${lng});
);
out center tags 80;`;
}

function inferPrimaryType(
  tags: Record<string, string>,
  category: PlaceCategory
): string {
  const candidate =
    tags.tourism ||
    tags.amenity ||
    tags.shop ||
    (tags.takeaway === 'yes' ? 'takeaway' : undefined);
  if (candidate) {
    return formatOsmTagLabel(candidate) ?? candidate;
  }
  if (category === 'restaurants') return 'Restaurant';
  if (category === 'meals') return 'Takeaway & Meals';
  return 'Lodging';
}

function buildAddress(tags: Record<string, string>): string {
  const streetPart = [tags['addr:housenumber'], tags['addr:street']]
    .filter(Boolean)
    .join(' ')
    .trim();
  const cityPart = [tags['addr:city'], tags['addr:state'], tags['addr:postcode']]
    .filter(Boolean)
    .join(' ')
    .trim();
  const parts = [streetPart, cityPart].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  if (tags['addr:full']) return tags['addr:full'];
  if (tags['addr:suburb'] || tags['addr:neighbourhood']) {
    return tags['addr:neighbourhood'] || tags['addr:suburb'];
  }
  return 'OpenStreetMap location';
}

function parseOverpassElement(
  el: OverpassElement,
  category: PlaceCategory,
  origin: LatLngLiteral
): NormalizedPlace | null {
  const tags = el.tags ?? {};
  const name = tags.name?.trim();
  if (!name) return null;

  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const rawWebsite = tags.website || tags['contact:website'] || tags.url;
  const websiteURI = rawWebsite
    ? rawWebsite.startsWith('http')
      ? rawWebsite
      : `https://${rawWebsite}`
    : undefined;

  const starsNum = tags.stars ? Number(tags.stars) : NaN;
  const openingHoursRaw = tags.opening_hours?.trim();

  return {
    id: `${el.type}/${el.id}`,
    osmType: el.type,
    osmId: el.id,
    category,
    displayName: name,
    formattedAddress: buildAddress(tags),
    location: { lat, lng },
    distanceMeters: calculateDistanceMeters(origin, { lat, lng }),
    primaryTypeLabel: inferPrimaryType(tags, category),
    cuisineLabel: formatOsmTagLabel(tags.cuisine),
    stars: Number.isFinite(starsNum) && starsNum > 0 ? starsNum : undefined,
    openingHoursRaw,
    isOpenNow: isOpenFromOsmHours(openingHoursRaw),
    phone: tags.phone || tags['contact:phone'] || undefined,
    websiteURI,
    osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    takeout:
      tags.takeaway === 'yes' || tags.takeaway === 'only'
        ? true
        : tags.takeaway === 'no'
          ? false
          : undefined,
    dineIn:
      tags.indoor_seating === 'yes' || tags.amenity === 'restaurant'
        ? true
        : tags.takeaway === 'only'
          ? false
          : undefined,
    delivery:
      tags.delivery === 'yes'
        ? true
        : tags.delivery === 'no'
          ? false
          : undefined,
    outdoorSeating: tags.outdoor_seating === 'yes' ? true : undefined,
    wheelchair:
      tags.wheelchair === 'yes' || tags.wheelchair === 'limited'
        ? true
        : undefined,
    internetAccess:
      tags.internet_access === 'wlan' || tags.internet_access === 'yes'
        ? true
        : undefined,
    vegetarian:
      tags['diet:vegetarian'] === 'yes' || tags['diet:vegetarian'] === 'only'
        ? true
        : undefined,
    vegan:
      tags['diet:vegan'] === 'yes' || tags['diet:vegan'] === 'only'
        ? true
        : undefined,
  };
}

export async function fetchNearbyPlacesOverpass(
  category: PlaceCategory,
  center: LatLngLiteral,
  radiusMeters: number,
  origin: LatLngLiteral,
  signal?: AbortSignal
): Promise<NormalizedPlace[]> {
  const query = buildOverpassQuery(category, center, radiusMeters);
  let lastError: Error | null = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal,
      });

      if (!response.ok) {
        lastError = new Error(`Overpass returned HTTP ${response.status}`);
        continue;
      }

      const data = (await response.json()) as OverpassResponse;
      const elements = data.elements ?? [];
      const seenIds = new Set<string>();
      const results: NormalizedPlace[] = [];

      for (const el of elements) {
        const parsed = parseOverpassElement(el, category, origin);
        if (!parsed) continue;
        // Deduplicate places with the same name within very close proximity
        const dedupeKey = `${parsed.displayName.toLowerCase()}:${parsed.location.lat.toFixed(4)},${parsed.location.lng.toFixed(4)}`;
        if (seenIds.has(dedupeKey)) continue;
        seenIds.add(dedupeKey);
        results.push(parsed);
      }

      results.sort((a, b) => a.distanceMeters - b.distanceMeters);
      return results;
    } catch (err) {
      if (signal?.aborted) {
        throw err;
      }
      lastError =
        err instanceof Error ? err : new Error('Overpass request failed');
    }
  }

  throw lastError ?? new Error('Unable to reach OpenStreetMap Overpass API.');
}

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  name?: string;
}

export async function searchLocationsNominatim(
  query: string,
  signal?: AbortSignal
): Promise<NominatimResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    trimmed
  )}&limit=5&accept-language=en`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Location search failed (${response.status})`);
  }
  const data = (await response.json()) as NominatimResult[];
  return Array.isArray(data) ? data : [];
}

interface OsrmStep {
  name?: string;
  distance: number;
  duration: number;
  maneuver?: {
    type?: string;
    modifier?: string;
  };
}

interface OsrmResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: {
      coordinates: Array<[number, number]>; // [lng, lat]
    };
    legs?: Array<{
      steps?: OsrmStep[];
    }>;
  }>;
}

function formatOsrmStep(step: OsrmStep): string {
  const type = step.maneuver?.type ?? 'continue';
  const mod = step.maneuver?.modifier ? ` ${step.maneuver.modifier}` : '';
  const road = step.name?.trim() ? ` onto ${step.name.trim()}` : '';

  switch (type) {
    case 'depart':
      return `Head${mod}${road || ' toward destination'}`;
    case 'arrive':
      return `Arrive at your destination${mod}`;
    case 'turn':
      return `Turn${mod}${road}`;
    case 'continue':
      return `Continue${mod}${road}`;
    case 'roundabout':
    case 'rotary':
      return `Take the roundabout${road}`;
    case 'fork':
      return `Keep${mod}${road}`;
    case 'merge':
      return `Merge${mod}${road}`;
    case 'new name':
      return `Continue${road}`;
    default:
      return `${type.charAt(0).toUpperCase() + type.slice(1)}${mod}${road}`;
  }
}

export async function fetchOsrmRoute(
  origin: LatLngLiteral,
  destination: NormalizedPlace,
  travelMode: TravelMode,
  signal?: AbortSignal
): Promise<RouteSummary> {
  const profile =
    travelMode === 'DRIVING'
      ? 'driving'
      : travelMode === 'BIKE'
        ? 'bike'
        : 'foot';

  const url = `https://router.project-osrm.org/route/v1/${profile}/${origin.lng},${origin.lat};${destination.location.lng},${destination.location.lat}?overview=full&geometries=geojson&steps=true`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Routing service returned HTTP ${response.status}`);
  }
  const data = (await response.json()) as OsrmResponse;
  const route = data.routes?.[0];
  if (!route) {
    throw new Error('No route found between these points.');
  }

  const coordinates: LatLngLiteral[] = route.geometry.coordinates.map(
    ([lng, lat]) => ({ lat, lng })
  );

  const steps: RouteStep[] = [];
  const rawSteps = route.legs?.[0]?.steps ?? [];
  for (const s of rawSteps) {
    if (s.distance < 1 && s.maneuver?.type !== 'arrive') continue;
    steps.push({
      instruction: formatOsrmStep(s),
      distanceMeters: s.distance,
      durationSeconds: s.duration,
    });
  }

  return {
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    travelMode,
    destinationId: destination.id,
    destinationName: destination.displayName,
    coordinates,
    steps,
  };
}
