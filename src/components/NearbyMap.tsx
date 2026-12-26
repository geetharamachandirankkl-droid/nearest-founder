import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Search } from 'lucide-react';
import type {
  LatLngLiteral,
  NormalizedPlace,
  PlaceCategory,
  RouteSummary,
} from '../types/places';
import { CATEGORY_CONFIG } from '../types/places';
import { calculateDistanceMeters, formatDistance } from '../utils/geo';

interface NearbyMapProps {
  center: LatLngLiteral;
  userLocation: LatLngLiteral | null;
  places: NormalizedPlace[];
  selectedPlace: NormalizedPlace | null;
  routeSummary: RouteSummary | null;
  routeActive: boolean;
  showSearchAreaButton: boolean;
  onMapIdleCenter: (center: LatLngLiteral) => void;
  onSearchThisArea: () => void;
  onSelectPlace: (place: NormalizedPlace) => void;
  onStartDirections: (place: NormalizedPlace) => void;
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getCategorySvg(category: PlaceCategory): string {
  if (category === 'restaurants') {
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;
  }
  if (category === 'meals') {
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`;
  }
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>`;
}

function createPlaceIcon(category: PlaceCategory, isSelected: boolean): L.DivIcon {
  const size = isSelected ? 40 : 32;
  const bg = isSelected ? '#0F6B5B' : CATEGORY_CONFIG[category].pinColor;
  const ring = isSelected ? 'box-shadow:0 0 0 3px rgba(26,29,33,0.28),0 4px 10px rgba(0,0,0,0.28);' : 'box-shadow:0 3px 8px rgba(0,0,0,0.24);';

  return L.divIcon({
    className: 'nearspot-marker-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#FFFFFF;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;${ring}transition:transform 150ms ease;">${getCategorySvg(category)}</div>`,
  });
}

function createOriginIcon(): L.DivIcon {
  return L.divIcon({
    className: 'nearspot-marker-icon',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:rgba(15,107,91,0.22);display:flex;align-items:center;justify-content:center;"><div style="width:14px;height:14px;border-radius:9999px;background:#0F6B5B;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div></div>`,
  });
}

export function NearbyMap({
  center,
  userLocation,
  places,
  selectedPlace,
  routeSummary,
  routeActive,
  showSearchAreaButton,
  onMapIdleCenter,
  onSearchThisArea,
  onSelectPlace,
  onStartDirections,
}: NearbyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const originMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const markerByIdRef = useRef<Record<string, L.Marker>>({});
  const lastCenterKeyRef = useRef<string>('');
  const lastIdleCenterRef = useRef<LatLngLiteral>(center);
  const onMapIdleCenterRef = useRef(onMapIdleCenter);
  const onSelectPlaceRef = useRef(onSelectPlace);
  const onStartDirectionsRef = useRef(onStartDirections);

  useEffect(() => {
    onMapIdleCenterRef.current = onMapIdleCenter;
    onSelectPlaceRef.current = onSelectPlace;
    onStartDirectionsRef.current = onStartDirections;
  });

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;
    mapRef.current = map;

    map.on('moveend', () => {
      const c = map.getCenter();
      const next = { lat: c.lat, lng: c.lng };
      if (calculateDistanceMeters(lastIdleCenterRef.current, next) > 80) {
        lastIdleCenterRef.current = next;
        onMapIdleCenterRef.current(next);
      }
    });

    // ResizeObserver keeps Leaflet tiles crisp when switching mobile tabs/viewports
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      originMarkerRef.current = null;
      routePolylineRef.current = null;
      markerByIdRef.current = {};
    };
  }, []);

  // Pan map when search center updates
  const centerKey = `${center.lat.toFixed(4)},${center.lng.toFixed(4)}`;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lastCenterKeyRef.current !== centerKey) {
      lastCenterKeyRef.current = centerKey;
      lastIdleCenterRef.current = center;
      map.panTo([center.lat, center.lng], { animate: true });
    }
  }, [centerKey, center]);

  // Update user/origin marker
  const originPos = userLocation ?? center;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (originMarkerRef.current) {
      originMarkerRef.current.setLatLng([originPos.lat, originPos.lng]);
    } else {
      originMarkerRef.current = L.marker([originPos.lat, originPos.lng], {
        icon: createOriginIcon(),
        zIndexOffset: 500,
        title: userLocation ? 'Your location' : 'Search center',
      }).addTo(map);
    }
  }, [originPos.lat, originPos.lng, userLocation]);

  // Render place markers and popups
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    const nextMarkerMap: Record<string, L.Marker> = {};

    for (const place of places) {
      const isSelected = selectedPlace?.id === place.id;
      const marker = L.marker([place.location.lat, place.location.lng], {
        icon: createPlaceIcon(place.category, isSelected),
        zIndexOffset: isSelected ? 1000 : 100,
        title: place.displayName,
      });

      const statusHtml =
        place.isOpenNow !== undefined
          ? ` · <span style="font-weight:600;color:${
              place.isOpenNow ? '#047857' : '#BE123C'
            };">${place.isOpenNow ? 'Open' : 'Closed'}</span>`
          : '';

      const popupContainer = document.createElement('div');
      popupContainer.style.padding = '12px';
      popupContainer.style.minWidth = '210px';
      popupContainer.innerHTML = `
        <p style="margin:0;font-size:11px;font-weight:500;color:#6B7280;">${escapeHtml(
          place.primaryTypeLabel || CATEGORY_CONFIG[place.category].label
        )}</p>
        <h4 style="margin:2px 0 0;font-size:14px;font-weight:700;color:#1A1D21;line-height:1.3;padding-right:16px;">${escapeHtml(
          place.displayName
        )}</h4>
        <div style="margin-top:4px;font-size:12px;color:#525866;">
          <span style="font-weight:600;color:#0F6B5B;">${escapeHtml(
            formatDistance(place.distanceMeters)
          )}</span>${statusHtml}
        </div>
      `;

      const dirBtn = document.createElement('button');
      dirBtn.type = 'button';
      dirBtn.textContent = 'Directions';
      dirBtn.style.cssText =
        'margin-top:10px;width:100%;padding:7px 12px;border-radius:7px;border:none;background:#0F6B5B;color:#FFFFFF;font-size:12px;font-weight:600;cursor:pointer;';
      dirBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onStartDirectionsRef.current(place);
      });
      popupContainer.appendChild(dirBtn);

      marker.bindPopup(popupContainer, { maxWidth: 260 });
      marker.on('click', () => {
        onSelectPlaceRef.current(place);
      });

      marker.addTo(layer);
      nextMarkerMap[place.id] = marker;
    }

    markerByIdRef.current = nextMarkerMap;
  }, [places, selectedPlace?.id]);

  // Open popup & softly pan when selectedPlace changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlace) return;
    const marker = markerByIdRef.current[selectedPlace.id];
    if (marker && !routeActive) {
      map.panTo([selectedPlace.location.lat, selectedPlace.location.lng], {
        animate: true,
      });
      marker.openPopup();
    }
  }, [selectedPlace?.id, routeActive]);

  // Render active OSRM route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routePolylineRef.current) {
      routePolylineRef.current.remove();
      routePolylineRef.current = null;
    }

    if (routeActive && routeSummary && routeSummary.coordinates.length > 1) {
      const latLngs: L.LatLngExpression[] = routeSummary.coordinates.map(
        (c) => [c.lat, c.lng]
      );
      const line = L.polyline(latLngs, {
        color: '#0F6B5B',
        weight: 5,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);
      routePolylineRef.current = line;
      map.fitBounds(line.getBounds(), { padding: [56, 56] });
    }
  }, [routeActive, routeSummary]);

  return (
    <div className="relative w-full h-full bg-[#ECEAE4]">
      <div ref={containerRef} className="w-full h-full" />

      {/* Floating "Search this area" button when user pans map */}
      {showSearchAreaButton && (
        <div className="pointer-events-none absolute top-4 left-0 right-0 flex justify-center z-[500] px-4">
          <button
            type="button"
            onClick={onSearchThisArea}
            className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-full bg-white text-[#1A1D21] border border-[#D9D6CE] shadow-md text-xs font-semibold hover:bg-[#F8F7F4] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B5B]"
          >
            <Search className="w-3.5 h-3.5 text-[#0F6B5B]" aria-hidden="true" />
            Search this area
          </button>
        </div>
      )}

      {/* Subtle Map Pin Legend */}
      <div className="hidden sm:flex items-center gap-4 px-3.5 py-2 rounded-lg bg-white/95 backdrop-blur-sm border border-[#E6E3DC] shadow-sm text-[11px] font-medium text-[#374151] absolute bottom-4 left-4 z-[500]">
        {(['restaurants', 'meals', 'lodging'] as PlaceCategory[]).map((cat) => (
          <div key={cat} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: CATEGORY_CONFIG[cat].pinColor }}
              aria-hidden="true"
            />
            <span>{CATEGORY_CONFIG[cat].shortLabel}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
