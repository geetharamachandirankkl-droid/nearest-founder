import {
  ArrowLeft,
  Bookmark,
  ExternalLink,
  Globe,
  Phone,
  Star,
  Clock,
  MapPin,
  Navigation,
  Car,
  Footprints,
  Bike,
  Loader2,
  UtensilsCrossed,
  ShoppingBag,
  BedDouble,
  X,
} from 'lucide-react';
import type {
  NormalizedPlace,
  RouteSummary,
  TravelMode,
} from '../types/places';
import { CATEGORY_CONFIG } from '../types/places';
import { formatDistance, formatDurationSeconds } from '../utils/geo';

interface PlaceDetailPanelProps {
  place: NormalizedPlace;
  isSaved: boolean;
  onBack: () => void;
  onToggleSave: (place: NormalizedPlace) => void;
  routeActive: boolean;
  travelMode: TravelMode;
  routeLoading: boolean;
  routeError: string | null;
  routeSummary: RouteSummary | null;
  onStartRoute: (mode: TravelMode) => void;
  onClearRoute: () => void;
}

const TRAVEL_MODES: {
  id: TravelMode;
  label: string;
  icon: typeof Footprints;
}[] = [
  { id: 'WALKING', label: 'Walk', icon: Footprints },
  { id: 'DRIVING', label: 'Drive', icon: Car },
  { id: 'BIKE', label: 'Bike', icon: Bike },
];

export function PlaceDetailPanel({
  place,
  isSaved,
  onBack,
  onToggleSave,
  routeActive,
  travelMode,
  routeLoading,
  routeError,
  routeSummary,
  onStartRoute,
  onClearRoute,
}: PlaceDetailPanelProps) {
  const categoryMeta = CATEGORY_CONFIG[place.category];

  const attributes: string[] = [];
  if (place.dineIn) attributes.push('Dine-in');
  if (place.takeout) attributes.push('Takeaway');
  if (place.delivery) attributes.push('Delivery');
  if (place.outdoorSeating) attributes.push('Outdoor seating');
  if (place.vegetarian) attributes.push('Vegetarian options');
  if (place.vegan) attributes.push('Vegan options');
  if (place.internetAccess) attributes.push('Wi-Fi');
  if (place.wheelchair) attributes.push('Wheelchair accessible');

  const CategoryIcon =
    place.category === 'restaurants'
      ? UtensilsCrossed
      : place.category === 'meals'
        ? ShoppingBag
        : BedDouble;

  const headerTint =
    place.category === 'restaurants'
      ? 'from-orange-50 via-amber-50/60 to-[#F8F7F4] text-[#C2410C]'
      : place.category === 'meals'
        ? 'from-amber-50 via-stone-50 to-[#F8F7F4] text-[#B45309]'
        : 'from-slate-100 via-stone-50 to-[#F8F7F4] text-[#334155]';

  const osmDirectionsUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_${
    travelMode === 'DRIVING' ? 'car' : travelMode === 'BIKE' ? 'bike' : 'foot'
  }&route=%3B${encodeURIComponent(`${place.location.lat},${place.location.lng}`)}`;

  return (
    <div className="flex flex-col h-full bg-white overflow-y-auto thin-scroll">
      {/* Top sticky navigation inside detail panel */}
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-[#E6E3DC] px-4 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525866] hover:text-[#1A1D21] min-h-[36px] pr-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] rounded"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to results
        </button>

        <button
          type="button"
          onClick={() => onToggleSave(place)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] ${
            isSaved
              ? 'border-[#0F6B5B] bg-[#0F6B5B]/10 text-[#0F6B5B]'
              : 'border-[#D9D6CE] text-[#1A1D21] hover:bg-[#F8F7F4]'
          }`}
        >
          <Bookmark
            className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`}
            aria-hidden="true"
          />
          {isSaved ? 'Saved' : 'Save'}
        </button>
      </div>

      {/* Editorial category band */}
      <div
        className={`px-5 py-6 bg-gradient-to-br ${headerTint} border-b border-[#E6E3DC]`}
      >
        <div className="flex items-center gap-2 text-xs font-medium">
          <CategoryIcon className="w-4 h-4" aria-hidden="true" />
          <span>{place.primaryTypeLabel || categoryMeta.label}</span>
          {place.cuisineLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#525866]">{place.cuisineLabel}</span>
            </>
          )}
        </div>

        <h2 className="mt-2 font-display text-2xl font-bold text-[#1A1D21] leading-tight">
          {place.displayName}
        </h2>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#525866]">
          <span className="font-semibold text-[#0F6B5B] tabular-nums">
            {formatDistance(place.distanceMeters)} away
          </span>
          {place.stars != null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#1A1D21] tabular-nums">
                <Star
                  className="w-3.5 h-3.5 fill-amber-500 text-amber-500"
                  aria-hidden="true"
                />
                {place.stars}-star
              </span>
            </>
          )}
          {place.isOpenNow !== undefined && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={
                  place.isOpenNow
                    ? 'text-emerald-700 font-medium'
                    : 'text-rose-700 font-medium'
                }
              >
                {place.isOpenNow ? 'Open now' : 'Closed now'}
              </span>
            </>
          )}
        </div>

        {attributes.length > 0 && (
          <p className="mt-3 text-xs text-[#525866] leading-relaxed">
            {attributes.join(' · ')}
          </p>
        )}
      </div>

      {/* Main details & directions */}
      <div className="p-5 flex-1">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-sm font-bold text-[#1A1D21]">
              Directions
            </h3>
            {routeActive && (
              <button
                type="button"
                onClick={onClearRoute}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#1A1D21] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Clear route
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F0EB] rounded-lg">
            {TRAVEL_MODES.map((mode) => {
              const Icon = mode.icon;
              const isSelected = routeActive && travelMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onStartRoute(mode.id)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 min-h-[40px] rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] ${
                    isSelected
                      ? 'bg-white text-[#0F6B5B] shadow-sm font-semibold'
                      : 'text-[#525866] hover:text-[#1A1D21]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {mode.label}
                </button>
              );
            })}
          </div>

          {!routeActive && (
            <button
              type="button"
              onClick={() => onStartRoute(travelMode)}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 min-h-[44px] rounded-lg bg-[#0F6B5B] text-white text-sm font-medium hover:bg-[#0B5447] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] focus-visible:ring-offset-2"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              Show Route on Map
            </button>
          )}

          {routeActive && routeLoading && (
            <div className="mt-3 py-3 flex items-center gap-2 text-xs text-[#525866]">
              <Loader2 className="w-4 h-4 animate-spin text-[#0F6B5B]" />
              Calculating route...
            </div>
          )}

          {routeActive && !routeLoading && routeError && (
            <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {routeError}
            </p>
          )}

          {routeActive &&
            !routeLoading &&
            routeSummary &&
            routeSummary.destinationId === place.id && (
              <div className="mt-3 pt-3 border-t border-[#E6E3DC]">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <p className="font-display text-lg font-bold text-[#1A1D21] tabular-nums">
                      {formatDurationSeconds(routeSummary.durationSeconds)}
                    </p>
                    <p className="text-xs text-[#525866] tabular-nums">
                      {formatDistance(routeSummary.distanceMeters)} ·{' '}
                      {TRAVEL_MODES.find(
                        (m) => m.id === routeSummary.travelMode
                      )?.label ?? routeSummary.travelMode}
                    </p>
                  </div>
                  <a
                    href={osmDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D9D6CE] text-xs font-medium text-[#1A1D21] hover:bg-[#F8F7F4] whitespace-nowrap shrink-0"
                  >
                    Open in OSM
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>

                {routeSummary.steps.length > 0 && (
                  <ol className="mt-3 divide-y divide-[#F0EDE6] max-h-52 overflow-y-auto thin-scroll pr-1">
                    {routeSummary.steps.slice(0, 12).map((step, idx) => (
                      <li
                        key={`${idx}-${step.distanceMeters}`}
                        className="py-2 flex items-start justify-between gap-3 text-xs"
                      >
                        <span className="text-[#1A1D21] leading-relaxed">
                          <span className="text-[#6B7280] tabular-nums mr-1.5">
                            {idx + 1}.
                          </span>
                          {step.instruction}
                        </span>
                        <span className="text-[#6B7280] tabular-nums whitespace-nowrap shrink-0">
                          {formatDistance(step.distanceMeters)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
        </div>

        {/* Contact & Hours */}
        <div className="mt-5 pt-5 border-t border-[#E6E3DC] space-y-3 text-sm">
          <div className="flex items-start gap-2.5 text-[#374151]">
            <MapPin
              className="w-4 h-4 text-[#6B7280] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-snug">{place.formattedAddress}</span>
          </div>

          {place.openingHoursRaw && (
            <div className="flex items-start gap-2.5 text-xs text-[#525866]">
              <Clock
                className="w-4 h-4 text-[#6B7280] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-relaxed tabular-nums">
                {place.openingHoursRaw}
              </span>
            </div>
          )}

          {place.phone && (
            <div className="flex items-center gap-2.5">
              <Phone
                className="w-4 h-4 text-[#6B7280] shrink-0"
                aria-hidden="true"
              />
              <a
                href={`tel:${place.phone}`}
                className="text-[#0F6B5B] hover:underline tabular-nums"
              >
                {place.phone}
              </a>
            </div>
          )}

          {place.websiteURI && (
            <div className="flex items-center gap-2.5 min-w-0">
              <Globe
                className="w-4 h-4 text-[#6B7280] shrink-0"
                aria-hidden="true"
              />
              <a
                href={place.websiteURI}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0F6B5B] hover:underline truncate"
              >
                {place.websiteURI.replace(/^https?:\/\/(www\.)?/, '')}
              </a>
            </div>
          )}

          <div className="pt-2">
            <a
              href={place.osmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6B5B] hover:underline"
            >
              View on OpenStreetMap
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
