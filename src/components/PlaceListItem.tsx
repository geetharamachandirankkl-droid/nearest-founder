import {
  UtensilsCrossed,
  ShoppingBag,
  BedDouble,
  Star,
  Bookmark,
  Navigation,
} from 'lucide-react';
import type { NormalizedPlace, PlaceCategory } from '../types/places';
import { formatDistance } from '../utils/geo';

interface PlaceListItemProps {
  place: NormalizedPlace;
  isSelected: boolean;
  isSaved: boolean;
  onSelect: (place: NormalizedPlace) => void;
  onToggleSave: (place: NormalizedPlace) => void;
  onDirections: (place: NormalizedPlace) => void;
}

function CategoryIcon({
  category,
  className,
}: {
  category: PlaceCategory;
  className?: string;
}) {
  if (category === 'restaurants') {
    return <UtensilsCrossed className={className} aria-hidden="true" />;
  }
  if (category === 'meals') {
    return <ShoppingBag className={className} aria-hidden="true" />;
  }
  return <BedDouble className={className} aria-hidden="true" />;
}

export function PlaceListItem({
  place,
  isSelected,
  isSaved,
  onSelect,
  onToggleSave,
  onDirections,
}: PlaceListItemProps) {
  const iconBg =
    place.category === 'restaurants'
      ? 'bg-orange-50 text-[#C2410C] border-orange-200/70'
      : place.category === 'meals'
        ? 'bg-amber-50 text-[#B45309] border-amber-200/70'
        : 'bg-slate-100 text-[#334155] border-slate-200/80';

  return (
    <article
      className={`group border-b border-[#E6E3DC] transition-colors ${
        isSelected ? 'bg-[#0F6B5B]/[0.05]' : 'bg-white hover:bg-[#F8F7F4]'
      }`}
    >
      <div className="flex items-start gap-3.5 p-4">
        <button
          type="button"
          onClick={() => onSelect(place)}
          className="flex items-start gap-3.5 flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] rounded-lg"
        >
          <div
            className={`w-12 h-12 rounded-xl border shrink-0 flex items-center justify-center ${iconBg}`}
          >
            <CategoryIcon category={place.category} className="w-5 h-5" />
          </div>

          <div className="flex-1 min-w-0">
            <h3
              className={`font-display text-[15px] font-bold leading-snug truncate ${
                isSelected ? 'text-[#0F6B5B]' : 'text-[#1A1D21]'
              }`}
            >
              {place.displayName}
            </h3>

            {/* Unboxed typographic metadata line */}
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#525866]">
              <span className="font-semibold text-[#0F6B5B] tabular-nums">
                {formatDistance(place.distanceMeters)}
              </span>
              {place.primaryTypeLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{place.primaryTypeLabel}</span>
                </>
              )}
              {place.stars != null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 font-medium text-[#1A1D21] tabular-nums">
                    <Star
                      className="w-3 h-3 fill-amber-500 text-amber-500"
                      aria-hidden="true"
                    />
                    {place.stars}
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
                    {place.isOpenNow ? 'Open' : 'Closed'}
                  </span>
                </>
              )}
              {place.takeout && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Takeaway</span>
                </>
              )}
            </div>

            {place.cuisineLabel && (
              <p className="mt-1 text-xs text-[#525866] truncate">
                {place.cuisineLabel}
              </p>
            )}
            <p className="mt-0.5 text-xs text-[#6B7280] truncate">
              {place.formattedAddress}
            </p>
          </div>
        </button>

        {/* Functional icon actions */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(place);
            }}
            aria-label={isSaved ? 'Remove from saved' : 'Save place'}
            title={isSaved ? 'Remove from saved' : 'Save place'}
            className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] ${
              isSaved
                ? 'text-[#0F6B5B] bg-[#0F6B5B]/10'
                : 'text-[#6B7280] hover:text-[#1A1D21] hover:bg-black/5'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDirections(place);
            }}
            aria-label={`Get directions to ${place.displayName}`}
            title="Get directions"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#525866] hover:text-[#0F6B5B] hover:bg-[#0F6B5B]/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B]"
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
