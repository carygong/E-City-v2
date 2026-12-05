import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Check,
  Copy,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import {
  haversineDistanceMeters,
  type KnownDeviceLocation,
  type LocationStatus,
} from '../hooks/useDeviceLocation';
import type { CommuteBriefing, LedgerEntry, PlaceLocation } from '../types/civic';
import { CurrencyIcon } from './CurrencyIcon';

interface CommuteMapPanelProps {
  homeLocation: PlaceLocation;
  onHomeLocationChange: (loc: PlaceLocation) => void;
  workplaceLocation: PlaceLocation | null;
  onWorkplaceLocationChange: (loc: PlaceLocation) => void;
  liveLocation: KnownDeviceLocation | null;
  locationStatus: LocationStatus;
  locationError: string | null;
  onRefreshLocation: () => void;
  onSetCurrentAsHome: () => void;
  commuteTrackingActive: boolean;
  onToggleCommuteTracking: (active: boolean) => void;
  onResetCommuteTracking: () => void;
  trackedMetersWalked: number;
  trackedTrail: google.maps.LatLngLiteral[];
  trackingElapsedSeconds: number;
  friendName: string;
  onFriendNameChange: (name: string) => void;
  friendCoWalking: boolean;
  onToggleFriendCoWalking: (active: boolean) => void;
  walkProgressPct: number;
  onWalkProgressChange: (pct: number) => void;
  arrivedAtWork: boolean;
  onArriveAtDestination: (distanceMeters: number, isLate: boolean, minutesLate: number) => void;
  onAwardWalkSegmentCoins: (metersWalked: number, withFriend: boolean) => void;
  arrivalDeadlineMinutes: number;
  currentTimeMinutes: number;
  isBreakOrReturn: boolean;
  coins: number;
  ledger: LedgerEntry[];
  wakeUpExerciseLabel: string;
}

interface RouteOverlayProps {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral | null;
  onRouteComputed: (data: {
    distanceMeters: number;
    durationMillis: number;
    pathPoints: google.maps.LatLngLiteral[];
  }) => void;
  onRouteError: (msg: string | null) => void;
}

function haversineMeters(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function LiveTrailOverlay({ trail }: { trail: google.maps.LatLngLiteral[] }) {
  const map = useMap();
  const polyRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return;

    if (trail.length < 2) {
      if (polyRef.current) {
        polyRef.current.setMap(null);
        polyRef.current = null;
      }
      return;
    }

    if (!polyRef.current) {
      polyRef.current = new google.maps.Polyline({
        path: trail,
        strokeColor: '#10B981',
        strokeOpacity: 0.95,
        strokeWeight: 6,
        map,
      });
    } else {
      polyRef.current.setPath(trail);
      if (polyRef.current.getMap() !== map) {
        polyRef.current.setMap(map);
      }
    }
  }, [map, trail]);

  useEffect(() => {
    return () => {
      if (polyRef.current) {
        polyRef.current.setMap(null);
        polyRef.current = null;
      }
    };
  }, []);

  return null;
}

function RouteOverlay({
  origin,
  destination,
  onRouteComputed,
  onRouteError,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);

  const originRef = useRef(origin);
  const destRef = useRef(destination);
  const onRouteComputedRef = useRef(onRouteComputed);
  const onRouteErrorRef = useRef(onRouteError);

  useEffect(() => {
    originRef.current = origin;
    destRef.current = destination;
    onRouteComputedRef.current = onRouteComputed;
    onRouteErrorRef.current = onRouteError;
  });

  // Round origin to ~11m (4 decimals) so small GPS jitter doesn't spam computeRoutes
  const originKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}`;
  const destKey = destination ? `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}` : '';

  useEffect(() => {
    if (!destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      return;
    }

    if (!routesLib || !map) {
      return;
    }

    const requestKey = `${originKey}->${destKey}:WALKING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originRef.current.lat, lng: originRef.current.lng },
        destination: { lat: destRef.current!.lat, lng: destRef.current!.lng },
        travelMode: 'WALKING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onRouteErrorRef.current(null);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onRouteErrorRef.current('No walking route found between these coordinates.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#2563EB',
            strokeWeight: 5,
            strokeOpacity: 0.85,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        const rawPath = primaryRoute.path ?? [];
        const pathPoints: google.maps.LatLngLiteral[] = rawPath.map((pt) => {
          const anyPt = pt as unknown as { lat: number | (() => number); lng: number | (() => number) };
          return {
            lat: typeof anyPt.lat === 'function' ? anyPt.lat() : Number(anyPt.lat),
            lng: typeof anyPt.lng === 'function' ? anyPt.lng() : Number(anyPt.lng),
          };
        });

        onRouteComputedRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? Math.round(haversineMeters(originRef.current, destRef.current!)),
          durationMillis: primaryRoute.durationMillis ?? 900000,
          pathPoints:
            pathPoints.length >= 2
              ? pathPoints
              : [originRef.current, destRef.current!],
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('429') ||
          msg.includes('OVER_QUERY_LIMIT')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteErrorRef.current('Unable to load route data. Check destination or API quota.');
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function PlaceSearchInput({
  label,
  placeholder,
  currentValue,
  originBias,
  onSelectPlace,
}: {
  label: string;
  placeholder: string;
  currentValue: string;
  originBias?: { lat: number; lng: number };
  onSelectPlace: (loc: PlaceLocation) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const { suggestions, isLoading, error, retry, resetSession } = useAutocompleteSuggestions(
    query,
    { origin: originBias }
  );

  const handleSelect = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;
    const place = suggestion.placePrediction.toPlace();
    try {
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      const loc = place.location;
      if (loc) {
        onSelectPlace({
          name: place.displayName || suggestion.placePrediction.text.text,
          address: place.formattedAddress || suggestion.placePrediction.text.text,
          lat: loc.lat(),
          lng: loc.lng(),
          placeId: place.id,
        });
      }
      setQuery('');
      setOpen(false);
      resetSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  };

  return (
    <div className="relative space-y-1.5">
      <label className="block text-xs font-medium text-slate-600">{label}</label>
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={currentValue || placeholder}
          className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
        {isLoading && (
          <Loader2 className="w-4 h-4 text-slate-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {error && (
        <div className="text-xs text-red-700 flex items-center justify-between pt-1">
          <span>Search unavailable.</span>
          <button type="button" onClick={retry} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handleSelect(suggestion)}
                  className="w-full text-left px-3.5 py-2.5 text-xs text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  {pred.text.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export const CommuteMapPanel: React.FC<CommuteMapPanelProps> = ({
  homeLocation,
  onHomeLocationChange,
  workplaceLocation,
  onWorkplaceLocationChange,
  liveLocation,
  locationStatus,
  locationError,
  onRefreshLocation,
  onSetCurrentAsHome,
  commuteTrackingActive,
  onToggleCommuteTracking,
  onResetCommuteTracking,
  trackedMetersWalked,
  trackedTrail,
  trackingElapsedSeconds,
  friendName,
  onFriendNameChange,
  friendCoWalking,
  onToggleFriendCoWalking,
  walkProgressPct,
  onWalkProgressChange,
  arrivedAtWork,
  onArriveAtDestination,
  onAwardWalkSegmentCoins,
  arrivalDeadlineMinutes,
  currentTimeMinutes,
  isBreakOrReturn,
  coins,
  ledger,
  wakeUpExerciseLabel,
}) => {
  const [routeDistanceMeters, setRouteDistanceMeters] = useState<number>(1450);
  const [routeDurationMillis, setRouteDurationMillis] = useState<number>(1080000);
  const [routePath, setRoutePath] = useState<google.maps.LatLngLiteral[]>([]);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [briefing, setBriefing] = useState<CommuteBriefing | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [breakSteppedOut, setBreakSteppedOut] = useState(false);

  const autocompleteBias = useMemo(
    () => (liveLocation ? { lat: liveLocation.lat, lng: liveLocation.lng } : undefined),
    [liveLocation?.lat, liveLocation?.lng]
  );

  const handleRouteComputed = useCallback(
    (data: { distanceMeters: number; durationMillis: number; pathPoints: google.maps.LatLngLiteral[] }) => {
      setRouteDistanceMeters(data.distanceMeters);
      setRouteDurationMillis(data.durationMillis);
      setRoutePath(data.pathPoints);
    },
    []
  );

  // When live tracker is turned ON, anchor citizenPosition strictly to real live GPS; otherwise support step preview
  const citizenPosition = useMemo<google.maps.LatLngLiteral>(() => {
    if (commuteTrackingActive && liveLocation) {
      return { lat: liveLocation.lat, lng: liveLocation.lng };
    }
    if (breakSteppedOut && workplaceLocation) {
      return {
        lat: workplaceLocation.lat + 0.0032,
        lng: workplaceLocation.lng - 0.0024,
      };
    }
    if (walkProgressPct === 0 && liveLocation) {
      return { lat: liveLocation.lat, lng: liveLocation.lng };
    }
    if (!workplaceLocation) return liveLocation ?? homeLocation;
    if (routePath.length >= 2) {
      const clamped = Math.max(0, Math.min(100, walkProgressPct)) / 100;
      const idx = Math.min(routePath.length - 1, Math.floor(clamped * (routePath.length - 1)));
      return routePath[idx];
    }
    const t = Math.max(0, Math.min(100, walkProgressPct)) / 100;
    return {
      lat: homeLocation.lat + (workplaceLocation.lat - homeLocation.lat) * t,
      lng: homeLocation.lng + (workplaceLocation.lng - homeLocation.lng) * t,
    };
  }, [breakSteppedOut, commuteTrackingActive, homeLocation, liveLocation, routePath, walkProgressPct, workplaceLocation]);

  const friendPosition = useMemo<google.maps.LatLngLiteral>(() => {
    return {
      lat: citizenPosition.lat + 0.00025,
      lng: citizenPosition.lng + 0.00025,
    };
  }, [citizenPosition]);

  const liveDistanceToHomeMeters = liveLocation
    ? Math.round(haversineDistanceMeters(liveLocation, homeLocation))
    : null;
  const liveDistanceToWorkMeters =
    liveLocation && workplaceLocation
      ? Math.round(haversineDistanceMeters(liveLocation, workplaceLocation))
      : null;

  const remainingMeters = useMemo(() => {
    if (!workplaceLocation) return 0;
    if (commuteTrackingActive && liveLocation) {
      // If route was computed directly from liveLocation, use exact Google walking route distance
      return routeDistanceMeters > 0
        ? routeDistanceMeters
        : Math.round(haversineMeters(liveLocation, workplaceLocation));
    }
    if (breakSteppedOut) {
      return Math.round(haversineMeters(citizenPosition, workplaceLocation));
    }
    return Math.max(0, Math.round(routeDistanceMeters * (1 - walkProgressPct / 100)));
  }, [
    breakSteppedOut,
    citizenPosition,
    commuteTrackingActive,
    liveLocation,
    routeDistanceMeters,
    walkProgressPct,
    workplaceLocation,
  ]);

  const estimatedWalkMinutes = useMemo(() => {
    if (commuteTrackingActive) {
      return Math.max(1, Math.round(routeDurationMillis / 60000));
    }
    return Math.max(1, Math.round((routeDurationMillis * (1 - walkProgressPct / 100)) / 60000));
  }, [commuteTrackingActive, routeDurationMillis, walkProgressPct]);

  const liveSpeedKmh = useMemo(() => {
    if (trackingElapsedSeconds < 5 || trackedMetersWalked < 5) return '0.0';
    return ((trackedMetersWalked / 1000) / (trackingElapsedSeconds / 3600)).toFixed(1);
  }, [trackedMetersWalked, trackingElapsedSeconds]);

  const formattedElapsed = `${String(Math.floor(trackingElapsedSeconds / 60)).padStart(2, '0')}:${String(
    trackingElapsedSeconds % 60
  ).padStart(2, '0')}`;

  const minutesLate = Math.max(0, currentTimeMinutes - arrivalDeadlineMinutes);
  const isLateNow = minutesLate > 0;

  const fetchAiBriefing = async () => {
    if (!workplaceLocation) return;
    setBriefingLoading(true);
    try {
      const res = await fetch('/api/commute/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationName: workplaceLocation.name,
          distanceMeters: remainingMeters || routeDistanceMeters,
          durationSeconds: Math.round(routeDurationMillis / 1000),
          minutesUntilStart: arrivalDeadlineMinutes - currentTimeMinutes,
          friendName: friendCoWalking ? friendName : undefined,
          wakeUpExercise: wakeUpExerciseLabel,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBriefing(data as CommuteBriefing);
      }
    } catch {
      // Ignore transient errors cleanly
    } finally {
      setBriefingLoading(false);
    }
  };

  const handleWalkStep = () => {
    if (!workplaceLocation) return;
    if (breakSteppedOut) {
      setBreakSteppedOut(false);
      onWalkProgressChange(100);
      onAwardWalkSegmentCoins(350, friendCoWalking);
      return;
    }
    const nextPct = Math.min(100, walkProgressPct + 25);
    const deltaPct = nextPct - walkProgressPct;
    if (deltaPct <= 0) return;
    const walkedMeters = Math.round((routeDistanceMeters * deltaPct) / 100);
    onWalkProgressChange(nextPct);
    onAwardWalkSegmentCoins(walkedMeters, friendCoWalking);

    if (nextPct === 100 && !arrivedAtWork) {
      onArriveAtDestination(routeDistanceMeters, isLateNow, minutesLate);
    }
  };

  const handleCopyInvite = () => {
    const code = `DAWN-${friendName.replace(/\s+/g, '').toUpperCase().slice(0, 6) || 'ALLY'}-15`;
    const url = `${window.location.origin}/?cowalk=${encodeURIComponent(code)}`;
    void navigator.clipboard?.writeText(url);
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2000);
  };

  const routeOrigin = useMemo<google.maps.LatLngLiteral>(() => {
    if (commuteTrackingActive && liveLocation) {
      return { lat: liveLocation.lat, lng: liveLocation.lng };
    }
    if (breakSteppedOut) {
      return citizenPosition;
    }
    return homeLocation;
  }, [breakSteppedOut, citizenPosition, commuteTrackingActive, homeLocation, liveLocation]);

  const mapCenter = useMemo<google.maps.LatLngLiteral>(() => {
    if (commuteTrackingActive && liveLocation) {
      return { lat: liveLocation.lat, lng: liveLocation.lng };
    }
    if (workplaceLocation) {
      return {
        lat: (homeLocation.lat + workplaceLocation.lat) / 2,
        lng: (homeLocation.lng + workplaceLocation.lng) / 2,
      };
    }
    return homeLocation;
  }, [commuteTrackingActive, homeLocation, liveLocation, workplaceLocation]);

  const baseWalkPoints = Math.max(15, Math.round(routeDistanceMeters / 50));
  const projectedWalkPoints = friendCoWalking
    ? Math.round(baseWalkPoints * 1.15)
    : baseWalkPoints;

  return (
    <section aria-labelledby="commute-heading" className="space-y-6">
      {/* Main 2-Column Map + Route Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Controls */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-blue-700">Route &amp; Co-Walk Quests</p>
                <h2 id="commute-heading" className="text-xl font-bold text-slate-900 mt-0.5">
                  Workplace &amp; School Route Tracker
                </h2>
              </div>
              <span
                className={`text-xs font-mono font-bold whitespace-nowrap shrink-0 ${
                  commuteTrackingActive ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {commuteTrackingActive ? 'Live GPS Tracking ON' : 'Tracker Off'}
              </span>
            </div>

            {/* Live GPS Commute Tracker Control Box */}
            <div
              className={`p-3.5 border-2 space-y-3 ${
                commuteTrackingActive
                  ? 'border-emerald-600 bg-emerald-50'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {commuteTrackingActive
                      ? 'Tracking Your Live Commute'
                      : 'Start Live Commute Tracking'}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {commuteTrackingActive
                      ? 'GPS movement updates route, trail, and awards Dawn Coins every 50m.'
                      : 'Turn on the tracker before walking to record GPS distance & progress.'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!workplaceLocation}
                    onClick={() => onToggleCommuteTracking(!commuteTrackingActive)}
                    className={`min-h-[38px] px-3.5 py-1.5 border-2 border-slate-900 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                      commuteTrackingActive
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500'
                    } disabled:opacity-45`}
                  >
                    {commuteTrackingActive ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause Tracker</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Turn On Tracker</span>
                      </>
                    )}
                  </button>
                  {(trackedMetersWalked > 0 || trackingElapsedSeconds > 0) && (
                    <button
                      type="button"
                      onClick={onResetCommuteTracking}
                      title="Reset current commute session"
                      aria-label="Reset commute session"
                      className="min-h-[38px] px-2.5 py-1.5 border-2 border-slate-300 bg-white text-slate-700 hover:border-slate-900"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/80 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 block">GPS Walked</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {trackedMetersWalked} m
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Elapsed</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {formattedElapsed}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Pace Speed</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {liveSpeedKmh} km/h
                  </span>
                </div>
              </div>
            </div>

            <PlaceSearchInput
              label="Workplace or School Destination (Google Maps)"
              placeholder="Search school, campus, or office..."
              currentValue={workplaceLocation ? `${workplaceLocation.name} · ${workplaceLocation.address}` : ''}
              originBias={autocompleteBias}
              onSelectPlace={(loc) => {
                onWorkplaceLocationChange(loc);
                onWalkProgressChange(0);
              }}
            />

            <div className="space-y-2">
              <PlaceSearchInput
                label="Home / Starting Location"
                placeholder="Search starting address..."
                currentValue={`${homeLocation.name} · ${homeLocation.address}`}
                originBias={autocompleteBias}
                onSelectPlace={(loc) => {
                  onHomeLocationChange(loc);
                  onWalkProgressChange(0);
                }}
              />
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 flex items-center gap-1.5 min-w-0">
                    <Navigation className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">
                      {locationStatus === 'known' && liveLocation
                        ? liveLocation.address
                        : locationStatus === 'detecting'
                          ? 'Detecting Current Location...'
                          : 'Location Permission Required'}
                    </span>
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    {liveLocation && (
                      <button
                        type="button"
                        onClick={onSetCurrentAsHome}
                        className="text-slate-700 font-semibold hover:text-blue-700 hover:underline whitespace-nowrap"
                      >
                        Set as Home
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onRefreshLocation}
                      className="text-blue-700 font-semibold hover:underline whitespace-nowrap"
                    >
                      Refresh GPS
                    </button>
                  </div>
                </div>
                {liveLocation ? (
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {liveDistanceToHomeMeters !== null
                      ? `${(liveDistanceToHomeMeters / 1000).toFixed(2)} km from Home`
                      : 'GPS active'}
                    {liveDistanceToWorkMeters !== null
                      ? ` · ${(liveDistanceToWorkMeters / 1000).toFixed(2)} km from Destination`
                      : ''}
                  </p>
                ) : (
                  <p className="text-slate-500">
                    {locationError || 'Allow location access to track your commute automatically.'}
                  </p>
                )}
              </div>
            </div>

            {/* Distance & Arrival Metrics */}
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
              <div>
                <span className="text-xs text-slate-500 block">Remaining</span>
                <span className="text-lg font-mono font-bold tabular-nums text-slate-900">
                  {(remainingMeters / 1000).toFixed(2)} km
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Walk ETA</span>
                <span className="text-lg font-mono font-bold tabular-nums text-slate-900">
                  {estimatedWalkMinutes} min
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Route Reward</span>
                <span className="text-lg font-mono font-bold tabular-nums text-emerald-700">
                  +{projectedWalkPoints} coins
                </span>
              </div>
            </div>

            {/* Friend Invite (+15% Bonus) */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-semibold text-slate-800">
                    Co-Walk with a Friend (+15% Dawn Coins)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFriendCoWalking(!friendCoWalking)}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    friendCoWalking
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {friendCoWalking ? 'Co-Walk Active' : 'Invite Friend'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={friendName}
                  onChange={(e) => onFriendNameChange(e.target.value)}
                  placeholder="Friend name or handle"
                  aria-label="Friend name for co-walk"
                  className="flex-1 h-10 px-3 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="h-10 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                >
                  {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedInvite ? 'Copied Link' : 'Share Route'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Walk Action & Arrival Check-In */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            {isBreakOrReturn && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2">
                <span>
                  {breakSteppedOut
                    ? `Break Tracker Active: ${remainingMeters}m back to class!`
                    : 'Break active: if you leave campus, location tracker guides you back.'}
                </span>
                <button
                  type="button"
                  onClick={() => setBreakSteppedOut((v) => !v)}
                  className="px-2.5 py-1 rounded bg-amber-900 text-white font-medium whitespace-nowrap"
                >
                  {breakSteppedOut ? 'Back at Class' : 'Simulate Step Out'}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {!arrivedAtWork && workplaceLocation && (
                <button
                  type="button"
                  onClick={() => onArriveAtDestination(remainingMeters || routeDistanceMeters, isLateNow, minutesLate)}
                  className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-lg border text-sm font-semibold transition-colors whitespace-nowrap ${
                    isLateNow
                      ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
                      : 'border-emerald-700 bg-emerald-600 text-white hover:bg-emerald-500'
                  }`}
                >
                  {isLateNow ? `Check In (${minutesLate}m Late)` : 'Check In at Destination'}
                </button>
              )}

              <button
                type="button"
                onClick={handleWalkStep}
                disabled={!workplaceLocation || (walkProgressPct >= 100 && !breakSteppedOut)}
                className="min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:border-slate-900 disabled:opacity-45 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Footprints className="w-3.5 h-3.5" />
                <span>
                  {breakSteppedOut
                    ? 'Walk Back to Class'
                    : walkProgressPct >= 100
                      ? 'Route Complete'
                      : `Demo Walk (${walkProgressPct}% → ${Math.min(100, walkProgressPct + 25)}%)`}
                </span>
              </button>
            </div>

            {isLateNow && !arrivedAtWork && (
              <p className="text-xs text-red-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Past arrival deadline by {minutesLate} min (-50 Dawn Coins late penalty applies).
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Live Interactive Google Map */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-bold text-slate-900">
                {workplaceLocation ? `Route to ${workplaceLocation.name}` : 'Select Workplace or School'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void fetchAiBriefing()}
              disabled={!workplaceLocation || briefingLoading}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              {briefingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-blue-600" />}
              <span>AI Route Briefing</span>
            </button>
          </div>

          <div className="w-full h-[460px] rounded-lg overflow-hidden border border-slate-200 relative">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={mapCenter}
              defaultZoom={14}
              gestureHandling="greedy"
              disableDefaultUI={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <AdvancedMarker position={homeLocation} title={`Home: ${homeLocation.name}`}>
                <Pin background="#0F172A" borderColor="#020617" glyphColor="#FFFFFF" />
              </AdvancedMarker>

              {workplaceLocation && (
                <AdvancedMarker position={workplaceLocation} title={workplaceLocation.name}>
                  <Pin background="#16A34A" borderColor="#14532D" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              )}

              <AdvancedMarker position={citizenPosition} title="Your Position">
                <div
                  className={`w-5 h-5 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] ${
                    commuteTrackingActive ? 'bg-emerald-500' : 'bg-blue-600'
                  }`}
                />
              </AdvancedMarker>

              {liveLocation && !commuteTrackingActive && walkProgressPct > 0 && (
                <AdvancedMarker
                  position={{ lat: liveLocation.lat, lng: liveLocation.lng }}
                  title={`Known Live GPS: ${liveLocation.address}`}
                >
                  <div className="w-4 h-4 bg-sky-400 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a]" />
                </AdvancedMarker>
              )}

              {friendCoWalking && (
                <AdvancedMarker position={friendPosition} title={`${friendName} (+15% Co-Walk)`}>
                  <div className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-semibold shadow border border-white whitespace-nowrap">
                    {friendName || 'Friend'} +15%
                  </div>
                </AdvancedMarker>
              )}

              <LiveTrailOverlay trail={trackedTrail} />

              <RouteOverlay
                origin={routeOrigin}
                destination={workplaceLocation}
                onRouteComputed={handleRouteComputed}
                onRouteError={setRouteError}
              />
            </GoogleMap>
          </div>

          {routeError && (
            <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {routeError}
            </div>
          )}

          {briefing && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">AI Commute Briefing</span>
                <span className="font-mono text-slate-600">
                  Status: {briefing.riskOfLateness.replace('_', ' ')} · +{briefing.estimatedCoins} Dawn Coins est.
                </span>
              </div>
              <p className="text-xs text-slate-700">{briefing.departureAdvice}</p>
              <p className="text-xs text-slate-500">{briefing.pacingTip}</p>
            </div>
          )}
        </div>
      </div>

      {/* Dawn Coins Wallet & Itemized Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Dawn Coins Wallet</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unified reward currency for workouts, on-time walks, and avatar prizes
              </p>
            </div>
            <CurrencyIcon size={32} />
          </div>

          <div className="py-3 border-y border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CurrencyIcon size={36} />
              <div>
                <span className="text-xs text-slate-500 block">Available Balance</span>
                <span className="text-3xl font-mono font-bold tabular-nums text-amber-600">
                  {coins}
                </span>
              </div>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-500">Dawn Coins</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="block font-mono font-bold text-emerald-700">+40 coins</span>
              <span className="text-slate-600">Morning workout</span>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="block font-mono font-bold text-emerald-700">+50 coins</span>
              <span className="text-slate-600">On-time arrival</span>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="block font-mono font-bold text-blue-700">+15% bonus</span>
              <span className="text-slate-600">Friend co-walk</span>
            </div>
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
              <span className="block font-mono font-bold text-red-700">-50 coins</span>
              <span className="text-red-800">Late arrival</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Dawn Coins Ledger</h3>
            <span className="text-xs text-slate-500 font-mono tabular-nums">{ledger.length} entries</span>
          </div>

          {ledger.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Complete your morning exercise or turn on the commute tracker to earn Dawn Coins.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {ledger.slice(0, 12).map((entry) => (
                <div key={entry.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{entry.reason}</p>
                    <p className="text-slate-500 font-mono">{entry.timestamp}</p>
                  </div>
                  <div className="text-right font-mono font-semibold tabular-nums shrink-0">
                    <span className={entry.coinsDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                      {entry.coinsDelta > 0 ? `+${entry.coinsDelta}` : entry.coinsDelta} coins
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
