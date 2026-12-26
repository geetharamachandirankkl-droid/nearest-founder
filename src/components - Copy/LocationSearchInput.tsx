import { useEffect, useRef, useState } from 'react';
import { Search, Loader2, X, MapPin } from 'lucide-react';
import type { LatLngLiteral } from '../types/places';
import {
  searchLocationsNominatim,
  type NominatimResult,
} from '../utils/overpass';

interface LocationSearchInputProps {
  onLocationSelect: (location: LatLngLiteral, label: string) => void;
  placeholder?: string;
}

export function LocationSearchInput({
  onLocationSelect,
  placeholder = 'Search a neighborhood, city, or address',
}: LocationSearchInputProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setSearchError(null);
      return;
    }

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setSearchError(null);

      searchLocationsNominatim(trimmed, controller.signal)
        .then((items) => {
          setResults(items);
          setOpen(true);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setLoading(false);
          setResults([]);
          setSearchError(
            err instanceof Error ? err.message : 'Unable to search locations.'
          );
        });
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSelect = (item: NominatimResult) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const shortLabel =
      item.name?.trim() || item.display_name.split(',').slice(0, 2).join(', ');
    setQuery(shortLabel);
    setOpen(false);
    setResults([]);
    onLocationSelect({ lat, lng }, shortLabel);
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-[#6B7280] absolute left-3 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label="Search neighborhood, city, or address"
          className="w-full min-h-[42px] pl-9 pr-9 rounded-[10px] border border-[#D9D6CE] bg-white text-sm text-[#1A1D21] placeholder:text-[#6B7280] focus:outline-none focus:border-[#0F6B5B] focus:ring-[3px] focus:ring-[#0F6B5B]/12 transition-all"
        />
        {loading && (
          <Loader2
            className="w-4 h-4 text-[#0F6B5B] animate-spin absolute right-3"
            aria-hidden="true"
          />
        )}
        {!loading && query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
              setSearchError(null);
            }}
            aria-label="Clear search"
            className="absolute right-2 p-1 rounded-md text-[#6B7280] hover:text-[#1A1D21] hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (results.length > 0 || searchError) && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 bg-white border border-[#E6E3DC] rounded-xl shadow-lg overflow-hidden z-40 divide-y divide-[#F0EDE6]"
        >
          {searchError && (
            <li className="px-3.5 py-2.5 text-xs text-rose-700">
              {searchError}
            </li>
          )}
          {results.map((item) => (
            <li key={item.place_id}>
              <button
                type="button"
                onClick={() => handleSelect(item)}
                className="w-full flex items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-[#F8F7F4] transition-colors cursor-pointer"
              >
                <MapPin
                  className="w-4 h-4 text-[#0F6B5B] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="text-xs text-[#1A1D21] leading-snug line-clamp-2">
                  {item.display_name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
