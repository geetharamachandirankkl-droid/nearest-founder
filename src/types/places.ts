export type PlaceCategory = 'restaurants' | 'meals' | 'lodging';

export type NavTab = PlaceCategory | 'saved';

export type SortOption = 'nearest' | 'name';

export type TravelMode = 'WALKING' | 'DRIVING' | 'BIKE';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface NormalizedPlace {
  id: string; // e.g. "node/123456" or "way/987654"
  osmType: 'node' | 'way' | 'relation';
  osmId: number;
  category: PlaceCategory;
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
  distanceMeters: number;
  primaryTypeLabel?: string;
  cuisineLabel?: string;
  stars?: number;
  openingHoursRaw?: string;
  isOpenNow?: boolean;
  phone?: string;
  websiteURI?: string;
  osmUrl: string;
  takeout?: boolean;
  dineIn?: boolean;
  delivery?: boolean;
  outdoorSeating?: boolean;
  wheelchair?: boolean;
  internetAccess?: boolean;
  vegetarian?: boolean;
  vegan?: boolean;
}

export interface SavedPlaceEntry {
  id: string;
  category: PlaceCategory;
  savedAt: number;
  snapshot: NormalizedPlace;
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds?: number;
}

export interface RouteSummary {
  distanceMeters: number;
  durationSeconds: number;
  travelMode: TravelMode;
  destinationId: string;
  destinationName: string;
  coordinates: LatLngLiteral[];
  steps: RouteStep[];
}

export interface CategoryMeta {
  id: PlaceCategory;
  label: string;
  shortLabel: string;
  description: string;
  pinColor: string;
  pinTextColor: string;
}

export const CATEGORY_CONFIG: Record<PlaceCategory, CategoryMeta> = {
  restaurants: {
    id: 'restaurants',
    label: 'Restaurants',
    shortLabel: 'Restaurants',
    description: 'Sit-down dining, local kitchens & bistros',
    pinColor: '#C2410C',
    pinTextColor: '#FFFFFF',
  },
  meals: {
    id: 'meals',
    label: 'Meals & Takeaway',
    shortLabel: 'Meals',
    description: 'Takeaway meals, fast food, cafes & bakeries',
    pinColor: '#B45309',
    pinTextColor: '#FFFFFF',
  },
  lodging: {
    id: 'lodging',
    label: 'Lodging',
    shortLabel: 'Lodging',
    description: 'Hotels, guesthouses, hostels & B&Bs',
    pinColor: '#334155',
    pinTextColor: '#FFFFFF',
  },
};

export const RADIUS_OPTIONS = [
  { value: 1000, label: '1 km' },
  { value: 2500, label: '2.5 km' },
  { value: 5000, label: '5 km' },
  { value: 10000, label: '10 km' },
] as const;

export const DEFAULT_CENTER: LatLngLiteral = {
  lat: 37.7749,
  lng: -122.4194,
};
