import { LocateFixed, Loader2 } from 'lucide-react';
import type { NavTab } from '../types/places';

interface TopBarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  savedCount: number;
  locating: boolean;
  onUseMyLocation: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'restaurants', label: 'Restaurants' },
  { id: 'meals', label: 'Meals & Takeaway' },
  { id: 'lodging', label: 'Lodging' },
  { id: 'saved', label: 'Saved' },
];

export function TopBar({
  activeTab,
  onTabChange,
  savedCount,
  locating,
  onUseMyLocation,
}: TopBarProps) {
  return (
    <header className="h-16 bg-white border-b border-[#E6E3DC] px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8 shrink-0 z-30">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={() => onTabChange('restaurants')}
        className="font-display text-lg font-extrabold tracking-tight text-[#1A1D21] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] rounded"
      >
        NEAREST FOUNDER<img src="/logo.png" alt="Nearest FounderLogo" class Name="h-8 w-8 rounded-md object-contain" />
        
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav
        aria-label="Place categories"
        className="hidden md:flex items-center gap-6 h-full"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative h-full inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] ${
                isActive
                  ? 'text-[#0F6B5B] font-semibold'
                  : 'text-[#525866] hover:text-[#1A1D21]'
              }`}
            >
              <span>
                {item.label}
                {item.id === 'saved' && savedCount > 0 && (
                  <span className="ml-1.5 text-xs tabular-nums text-[#6B7280]">
                    ({savedCount})
                  </span>
                )}
              </span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0F6B5B]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onUseMyLocation}
          disabled={locating}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#0F6B5B] text-white text-sm font-medium hover:bg-[#0B5447] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B] focus-visible:ring-offset-2"
        >
          {locating ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed className="w-4 h-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {locating ? 'Locating...' : 'Use My Location'}
          </span>
          <span className="sm:hidden">{locating ? 'Locating' : 'Locate'}</span>
        </button>
      </div>
    </header>
  );
}
