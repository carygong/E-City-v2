import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlaceLocation } from '../types/civic';

export type LocationStatus = 'detecting' | 'known' | 'denied' | 'unavailable';

export interface KnownDeviceLocation extends PlaceLocation {
  accuracyMeters?: number;
  speedMps?: number | null;
  headingDeg?: number | null;
  timestampMs?: number;
  updatedAt: string;
}

function approxMetersBetween(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function haversineDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  return approxMetersBetween(a.lat, a.lng, b.lat, b.lng);
}

const KNOWN_LOC_STORAGE_KEY = 'civicpace_last_known_loc_v1';

function loadCachedLocation(): KnownDeviceLocation | null {
  try {
    const raw = window.localStorage.getItem(KNOWN_LOC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KnownDeviceLocation;
    if (
      parsed &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function useDeviceLocation() {
  const [location, setLocation] = useState<KnownDeviceLocation | null>(() => loadCachedLocation());
  const [status, setStatus] = useState<LocationStatus>(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return 'unavailable';
    return loadCachedLocation() ? 'known' : 'detecting';
  });
  const [error, setError] = useState<string | null>(null);
  const [gpsFixCount, setGpsFixCount] = useState<number>(0);

  const lastGeocodedRef = useRef<{
    lat: number;
    lng: number;
    name: string;
    address: string;
    placeId?: string;
    fetchedAtMs: number;
  } | null>(
    loadCachedLocation()
      ? {
          lat: loadCachedLocation()!.lat,
          lng: loadCachedLocation()!.lng,
          name: loadCachedLocation()!.name,
          address: loadCachedLocation()!.address,
          placeId: loadCachedLocation()!.placeId,
          fetchedAtMs: 0,
        }
      : null
  );
  const geocodeInFlightRef = useRef(false);

  const commitPosition = useCallback(async (pos: GeolocationPosition) => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const accuracyMeters = Math.round(pos.coords.accuracy || 0);
    const speedMps =
      typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed)
        ? Math.max(0, pos.coords.speed)
        : null;
    const headingDeg =
      typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading)
        ? Math.round(pos.coords.heading)
        : null;
    const timestampMs = pos.timestamp || Date.now();
    const updatedAt = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const prevGeo = lastGeocodedRef.current;
    const nowMs = Date.now();
    const movedFar =
      !prevGeo || approxMetersBetween(prevGeo.lat, prevGeo.lng, lat, lng) > 120;
    const cooldownElapsed = !prevGeo || nowMs - prevGeo.fetchedAtMs > 10000;

    let name = prevGeo?.name || 'Current Location';
    let address = prevGeo?.address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    let placeId = prevGeo?.placeId;

    // Immediately stream fresh coordinates without blocking on reverse geocoding
    const immediate: KnownDeviceLocation = {
      name,
      address,
      lat,
      lng,
      placeId,
      accuracyMeters,
      speedMps,
      headingDeg,
      timestampMs,
      updatedAt,
    };
    setLocation(immediate);
    setStatus('known');
    setError(null);
    setGpsFixCount((c) => c + 1);

    try {
      window.localStorage.setItem(KNOWN_LOC_STORAGE_KEY, JSON.stringify(immediate));
    } catch {
      // Ignore storage errors
    }

    if (movedFar && cooldownElapsed && !geocodeInFlightRef.current) {
      geocodeInFlightRef.current = true;
      try {
        const res = await fetch(
          `/api/location/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
        );
        if (res.ok) {
          const data = (await res.json()) as {
            name?: string;
            address?: string;
            placeId?: string;
          };
          if (data.name) name = data.name;
          if (data.address) address = data.address;
          if (data.placeId) placeId = data.placeId;
        }
      } catch {
        // Keep coordinate fallback cleanly
      } finally {
        geocodeInFlightRef.current = false;
      }

      lastGeocodedRef.current = { lat, lng, name, address, placeId, fetchedAtMs: Date.now() };
      setLocation((latest) => {
        const next: KnownDeviceLocation = latest
          ? { ...latest, name, address, placeId }
          : { ...immediate, name, address, placeId };
        try {
          window.localStorage.setItem(KNOWN_LOC_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }
  }, []);

  const refreshLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setError('Browser geolocation is unavailable in this environment.');
      return;
    }

    setStatus((prev) => (prev === 'known' ? 'known' : 'detecting'));
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void commitPosition(pos);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setError('Location permission denied. Allow location access or pick your place on the map.');
        } else {
          setStatus((prev) => (prev === 'known' ? 'known' : 'unavailable'));
          setError(err.message || 'Unable to acquire live GPS signal.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [commitPosition]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      return;
    }

    refreshLocation();

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void commitPosition(pos);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setError('Location permission denied. Allow location access or pick your place on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [commitPosition, refreshLocation]);

  return {
    location,
    status,
    error,
    gpsFixCount,
    refreshLocation,
  };
}
