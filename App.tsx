import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  UtensilsCrossed,
  ShoppingBag,
  BedDouble,
  Bookmark,
  Map as MapIcon,
  List,
  RefreshCw,
  AlertCircle,
  Loader2,
  MapPin,
} from 'lucide-react';
import type {
  LatLngLiteral,
  NavTab,
  NormalizedPlace,
  PlaceCategory,
  RouteSummary,
  SavedPlaceEntry,
  SortOption,
  TravelMode,
} from './types/places';
import {
  CATEGORY_CONFIG,
  DEFAULT_CENTER,
  RADIUS_OPTIONS,
} from './types/places';
import {
  calculateDistanceMeters,
  formatDistance,
  formatDurationSeconds,
} from './utils/geo';
import {
  fetchNearbyPlacesOverpass,
  fetchOsrmRoute,
} from './utils/overpass';
import { loadSavedPlaces, toggleSavedPlace } from './utils/savedPlaces';
import { TopBar } from './components/TopBar';
import { LocationSearchInput } from './components/LocationSearchInput';
import { PlaceListItem } from './components/PlaceListItem';
import { PlaceDetailPanel } from './components/PlaceDetailPanel';
import { NearbyMap } from './components/NearbyMap';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('restaurants');
  const [savedEntries, setSavedEntries] = useState<SavedPlaceEntry[]>(() =>
    loadSavedPlaces()
  );

  const [searchCenter, setSearchCenter] = useState<LatLngLiteral>(DEFAULT_CENTER);
  const [areaLabel, setAreaLabel] = useState<string>('San Francisco, CA');
  const [userLocation, setUserLocation] = useState<LatLngLiteral | null>(null);
  const [locating, setLocating] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const [radiusMeters, setRadiusMeters] = useState<number>(2500);
  const [sortBy, setSortBy] = useState<SortOption>('nearest');
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(false);

  const [places, setPlaces] = useState<NormalizedPlace[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState<number>(0);

  const [selectedPlace, setSelectedPlace] = useState<NormalizedPlace | null>(null);

  const [routeActive, setRouteActive] = useState<boolean>(false);
  const [routeTarget, setRouteTarget] = useState<NormalizedPlace | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>('WALKING');
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [pannedCenter, setPannedCenter] = useState<LatLngLiteral>(DEFAULT_CENTER);
  const [showSearchAreaButton, setShowSearchAreaButton] = useState<boolean>(false);

  const activeCategory: PlaceCategory | null =
    activeTab === 'saved' ? null : activeTab;

  const centerKey = `${searchCenter.lat.toFixed(4)},${searchCenter.lng.toFixed(4)}`;
  const searchCenterRef = useRef(searchCenter);
  const userLocationRef = useRef(userLocation);
  const routeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    searchCenterRef.current = searchCenter;
    userLocationRef.current = userLocation;
  });

  // Fetch nearby places from OpenStreetMap Overpass API
  useEffect(() => {
    if (!activeCategory) return;

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setShowSearchAreaButton(false);

    const center = searchCenterRef.current;
    const origin = userLocationRef.current ?? center;

    fetchNearbyPlacesOverpass(
      activeCategory,
      center,
      radiusMeters,
      origin,
      controller.signal
    )
      .then((results) => {
        if (controller.signal.aborted) return;
        setPlaces(results);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Overpass search error:', err);
        setPlaces([]);
        setLoading(false);
        setError(
          'OpenStreetMap Overpass servers are busy right now. Please try again in a moment.'
        );
      });

    return () => {
      controller.abort();
    };
  }, [activeCategory, centerKey, radiusMeters, retryTick]);

  // Compute route via free OSRM API when route is active
  useEffect(() => {
    if (!routeActive || !routeTarget) {
      routeAbortRef.current?.abort();
      setRouteSummary(null);
      setRouteError(null);
      setRouteLoading(false);
      return;
    }

    routeAbortRef.current?.abort();
    const controller = new AbortController();
    routeAbortRef.current = controller;

    const origin = userLocationRef.current ?? searchCenterRef.current;
    setRouteLoading(true);
    setRouteError(null);

    fetchOsrmRoute(origin, routeTarget, travelMode, controller.signal)
      .then((summary) => {
        if (controller.signal.aborted) return;
        setRouteSummary(summary);
        setRouteLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.error('OSRM route error:', err);
        setRouteSummary(null);
        setRouteLoading(false);
        setRouteError(
          'Unable to calculate route right now. Try switching travel modes or opening in OpenStreetMap.'
        );
      });

    return () => {
      controller.abort();
    };
  }, [routeActive, routeTarget?.id, travelMode]);

  const handleToggleSave = useCallback((place: NormalizedPlace) => {
    setSavedEntries((prev) => toggleSavedPlace(prev, place));
  }, []);

  const handleTabChange = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    setSelectedPlace(null);
    setRouteActive(false);
    setRouteTarget(null);
    setRouteSummary(null);
    setRouteError(null);
  }, []);

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationNotice(
        'Location access is unavailable in this browser. Search for an address above instead.'
      );
      return;
    }

    setLocating(true);
    setLocationNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: LatLngLiteral = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(coords);
        setSearchCenter(coords);
        setAreaLabel('Near your current location');
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationNotice(
          'Location permission was declined. Search any neighborhood or city above to explore.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  const handleLocationSelect = useCallback(
    (loc: LatLngLiteral, label: string) => {
      setSearchCenter(loc);
      setAreaLabel(label);
      setLocationNotice(null);
      setSelectedPlace(null);
      setRouteActive(false);
      setRouteTarget(null);
      setRouteSummary(null);
    },
    []
  );

  const handleSelectPlace = useCallback(
    (place: NormalizedPlace) => {
      setSelectedPlace(place);
      if (routeTarget && routeTarget.id !== place.id) {
        setRouteActive(false);
        setRouteTarget(null);
        setRouteSummary(null);
        setRouteError(null);
      }
    },
    [routeTarget]
  );

  const handleStartDirections = useCallback(
    (place: NormalizedPlace, mode?: TravelMode) => {
      setSelectedPlace(place);
      setRouteTarget(place);
      setRouteActive(true);
      if (mode) setTravelMode(mode);
      setMobileView('map');
    },
    []
  );

  const handleMapIdleCenter = useCallback(
    (nextCenter: LatLngLiteral) => {
      setPannedCenter(nextCenter);
      if (
        activeTab !== 'saved' &&
        calculateDistanceMeters(searchCenterRef.current, nextCenter) > 450
      ) {
        setShowSearchAreaButton(true);
      }
    },
    [activeTab]
  );

  const handleSearchThisArea = useCallback(() => {
    setSearchCenter(pannedCenter);
    setAreaLabel('Map area');
    setShowSearchAreaButton(false);
  }, [pannedCenter]);

  const savedIdSet = useMemo(() => {
    const mapObj: Record<string, boolean> = {};
    for (const entry of savedEntries) {
      mapObj[entry.id] = true;
    }
    return mapObj;
  }, [savedEntries]);

  const visiblePlaces = useMemo(() => {
    const origin = userLocation ?? searchCenter;
    const source: NormalizedPlace[] =
      activeTab === 'saved'
        ? savedEntries.map((entry) => ({
            ...entry.snapshot,
            distanceMeters: calculateDistanceMeters(
              origin,
              entry.snapshot.location
            ),
          }))
        : places.map((p) => ({
            ...p,
            distanceMeters: calculateDistanceMeters(origin, p.location),
          }));

    const filtered = openNowOnly
      ? source.filter((p) => p.isOpenNow === true)
      : source;

    if (sortBy === 'nearest') {
      filtered.sort((a, b) => a.distanceMeters - b.distanceMeters);
    } else {
      filtered.sort((a, b) => a.displayName.localeCompare(b.displayName));
    }
    return filtered;
  }, [activeTab, savedEntries, places, openNowOnly, sortBy, userLocation, searchCenter]);

  return (
    <div className="h-screen flex flex-col bg-[#F8F7F4] overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        savedCount={savedEntries.length}
        locating={locating}
        onUseMyLocation={handleUseMyLocation}
      />

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row relative overflow-hidden">
        {/* Left Results / Detail Sidebar */}
        <section
          aria-label="Nearby places"
          className={`${
            mobileView === 'list' ? 'flex' : 'hidden'
          } lg:flex flex-col w-full lg:w-[420px] xl:w-[450px] shrink-0 h-full bg-white border-r border-[#E6E3DC] overflow-hidden z-10`}
        >
          {selectedPlace ? (
            <PlaceDetailPanel
              place={selectedPlace}
              isSaved={Boolean(savedIdSet[selectedPlace.id])}
              onBack={() => setSelectedPlace(null)}
              onToggleSave={handleToggleSave}
              routeActive={routeActive && routeTarget?.id === selectedPlace.id}
              travelMode={travelMode}
              routeLoading={routeLoading}
              routeError={routeError}
              routeSummary={routeSummary}
              onStartRoute={(mode) => handleStartDirections(selectedPlace, mode)}
              onClearRoute={() => {
                setRouteActive(false);
                setRouteTarget(null);
                setRouteSummary(null);
                setRouteError(null);
              }}
            />
          ) : (
            <>
              {/* Search & Controls Header */}
              <div className="p-4 border-b border-[#E6E3DC] space-y-3 shrink-0 bg-white">
                <LocationSearchInput onLocationSelect={handleLocationSelect} />

                {/* Active location context */}
                <div className="flex items-center justify-between gap-2 text-xs text-[#525866]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <MapPin
                      className="w-3.5 h-3.5 text-[#0F6B5B] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-[#1A1D21]">
                      {areaLabel}
                    </span>
                  </span>
                  {activeTab !== 'saved' && (
                    <span className="tabular-nums shrink-0 text-[#6B7280]">
                      {visiblePlaces.length} nearby
                    </span>
                  )}
                </div>

                {locationNotice && (
                  <p className="text-xs text-[#525866] bg-[#F8F7F4] border border-[#E6E3DC] rounded-lg px-3 py-2">
                    {locationNotice}
                  </p>
                )}

                {/* Filter & Sort Controls */}
                {activeTab !== 'saved' && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <div className="inline-flex items-center p-0.5 bg-[#F2F0EB] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setSortBy('nearest')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          sortBy === 'nearest'
                            ? 'bg-white text-[#1A1D21] shadow-sm font-semibold'
                            : 'text-[#525866] hover:text-[#1A1D21]'
                        }`}
                      >
                        Nearest
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortBy('name')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          sortBy === 'name'
                            ? 'bg-white text-[#1A1D21] shadow-sm font-semibold'
                            : 'text-[#525866] hover:text-[#1A1D21]'
                        }`}
                      >
                        A–Z
                      </button>
                    </div>

                    <select
                      aria-label="Search radius"
                      value={radiusMeters}
                      onChange={(e) => setRadiusMeters(Number(e.target.value))}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#D9D6CE] bg-white text-[#1A1D21] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B]"
                    >
                      {RADIUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          Within {opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setOpenNowOnly((prev) => !prev)}
                      aria-pressed={openNowOnly}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        openNowOnly
                          ? 'border-[#0F6B5B] bg-[#0F6B5B]/10 text-[#0F6B5B] font-semibold'
                          : 'border-[#D9D6CE] bg-white text-[#525866] hover:text-[#1A1D21]'
                      }`}
                    >
                      Open now
                    </button>
                  </div>
                )}
              </div>

              {/* Scrollable Results List */}
              <div className="flex-1 overflow-y-auto thin-scroll pb-16 lg:pb-0">
                {loading && activeTab !== 'saved' && (
                  <div className="p-8 flex flex-col items-center justify-center text-center text-sm text-[#525866] gap-2.5">
                    <Loader2 className="w-5 h-5 animate-spin text-[#0F6B5B]" />
                    <span>
                      Finding nearby{' '}
                      {CATEGORY_CONFIG[activeTab].label.toLowerCase()}...
                    </span>
                  </div>
                )}

                {!loading && error && activeTab !== 'saved' && (
                  <div className="m-4 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-900">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                      <div className="text-xs leading-relaxed">
                        <p className="font-semibold">{error}</p>
                        <button
                          type="button"
                          onClick={() => setRetryTick((n) => n + 1)}
                          className="mt-2 inline-flex items-center gap-1.5 font-semibold text-rose-800 hover:underline cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Try again
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {(!loading || activeTab === 'saved') &&
                  !(error && activeTab !== 'saved') &&
                  visiblePlaces.length === 0 && (
                    <div className="p-8 text-center">
                      <p className="font-display text-base font-bold text-[#1A1D21]">
                        {activeTab === 'saved'
                          ? 'No saved spots yet'
                          : openNowOnly
                            ? 'No places with verified open hours'
                            : 'No places found in this radius'}
                      </p>
                      <p className="mt-1.5 text-xs text-[#6B7280] leading-relaxed max-w-xs mx-auto">
                        {activeTab === 'saved'
                          ? 'Tap the bookmark icon on any restaurant, meal spot, or stay to keep it handy offline.'
                          : openNowOnly
                            ? 'Turn off the Open now filter to see all mapped places in this area.'
                            : 'Try expanding the search radius or searching a nearby neighborhood.'}
                      </p>
                      {activeTab !== 'saved' && openNowOnly && (
                        <button
                          type="button"
                          onClick={() => setOpenNowOnly(false)}
                          className="mt-4 px-4 py-2 rounded-lg border border-[#D9D6CE] text-xs font-medium text-[#1A1D21] hover:bg-[#F8F7F4] cursor-pointer"
                        >
                          Show all places
                        </button>
                      )}
                      {activeTab !== 'saved' &&
                        !openNowOnly &&
                        radiusMeters < 10000 && (
                          <button
                            type="button"
                            onClick={() => setRadiusMeters(10000)}
                            className="mt-4 px-4 py-2 rounded-lg border border-[#D9D6CE] text-xs font-medium text-[#1A1D21] hover:bg-[#F8F7F4] cursor-pointer"
                          >
                            Expand to 10 km
                          </button>
                        )}
                    </div>
                  )}

                {(!loading || activeTab === 'saved') &&
                  !(error && activeTab !== 'saved') &&
                  visiblePlaces.map((place) => (
                    <PlaceListItem
                      key={place.id}
                      place={place}
                      isSelected={false}
                      isSaved={Boolean(savedIdSet[place.id])}
                      onSelect={handleSelectPlace}
                      onToggleSave={handleToggleSave}
                      onDirections={(p) => handleStartDirections(p)}
                    />
                  ))}
              </div>
            </>
          )}
        </section>

        {/* Right Interactive OpenStreetMap View */}
        <section
          aria-label="Map view"
          className={`${
            mobileView === 'map' ? 'block' : 'hidden'
          } lg:block flex-1 min-w-0 min-h-0 h-full relative`}
        >
          <NearbyMap
            center={searchCenter}
            userLocation={userLocation}
            places={visiblePlaces}
            selectedPlace={selectedPlace}
            routeSummary={routeSummary}
            routeActive={routeActive}
            showSearchAreaButton={showSearchAreaButton}
            onMapIdleCenter={handleMapIdleCenter}
            onSearchThisArea={handleSearchThisArea}
            onSelectPlace={handleSelectPlace}
            onStartDirections={(p) => handleStartDirections(p)}
          />

          {routeActive && routeSummary && !selectedPlace && (
            <div className="absolute top-4 left-4 right-4 sm:right-auto sm:max-w-xs z-[500] bg-white border border-[#E6E3DC] rounded-xl shadow-md px-4 py-3">
              <p className="text-xs font-medium text-[#525866] truncate">
                Route to {routeSummary.destinationName}
              </p>
              <p className="font-display text-base font-bold text-[#1A1D21] tabular-nums">
                {formatDurationSeconds(routeSummary.durationSeconds)} ·{' '}
                {formatDistance(routeSummary.distanceMeters)}
              </p>
            </div>
          )}
        </section>

        {/* Mobile Floating Map/List Switcher */}
        <div className="lg:hidden fixed bottom-[68px] left-1/2 -translate-x-1/2 z-[600]">
          <button
            type="button"
            onClick={() =>
              setMobileView((v) => (v === 'list' ? 'map' : 'list'))
            }
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[#1A1D21] text-white text-xs font-semibold shadow-lg active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
          >
            {mobileView === 'list' ? (
              <>
                <MapIcon className="w-4 h-4" aria-hidden="true" />
                Show Map
              </>
            ) : (
              <>
                <List className="w-4 h-4" aria-hidden="true" />
                Show List
              </>
            )}
          </button>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden h-14 bg-white border-t border-[#E6E3DC] grid grid-cols-4 shrink-0 z-30"
      >
        {(
          [
            { id: 'restaurants', label: 'Dine', icon: UtensilsCrossed },
            { id: 'meals', label: 'Meals', icon: ShoppingBag },
            { id: 'lodging', label: 'Lodging', icon: BedDouble },
            { id: 'saved', label: 'Saved', icon: Bookmark },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                isActive ? 'text-[#0F6B5B]' : 'text-[#6B7280]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
