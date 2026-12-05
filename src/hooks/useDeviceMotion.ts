import { useCallback, useEffect, useRef, useState } from 'react';

export type MotionPermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported';
export type MotionActivityLevel = 'stationary' | 'walking' | 'active';

export interface DeviceMotionTelemetry {
  supported: boolean;
  permissionState: MotionPermissionState;
  active: boolean;
  linearAccelMps2: number;
  peakAccelMps2: number;
  stepsCount: number;
  cadenceSpm: number;
  compassHeadingDeg: number | null;
  motionLevel: MotionActivityLevel;
  lastMovementAtMs: number;
  requestMotionPermission: () => Promise<boolean>;
  resetMotionCounters: () => void;
}

type DeviceMotionConstructorWithPerm = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

type DeviceOrientationConstructorWithPerm = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

export function useDeviceMotion(enabled = true): DeviceMotionTelemetry {
  const isMotionSupported =
    typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  const needsExplicitIosPerm =
    isMotionSupported &&
    typeof (window.DeviceMotionEvent as DeviceMotionConstructorWithPerm).requestPermission ===
      'function';

  const [permissionState, setPermissionState] = useState<MotionPermissionState>(() => {
    if (!isMotionSupported) return 'unsupported';
    return needsExplicitIosPerm ? 'prompt' : 'granted';
  });
  const [active, setActive] = useState(false);
  const [linearAccelMps2, setLinearAccelMps2] = useState(0);
  const [peakAccelMps2, setPeakAccelMps2] = useState(0);
  const [stepsCount, setStepsCount] = useState(0);
  const [cadenceSpm, setCadenceSpm] = useState(0);
  const [compassHeadingDeg, setCompassHeadingDeg] = useState<number | null>(null);
  const [lastMovementAtMs, setLastMovementAtMs] = useState(0);

  const gravityRef = useRef<{ x: number; y: number; z: number }>({ x: 0, y: 0, z: 9.81 });
  const prevMagRef = useRef(0);
  const risingRef = useRef(false);
  const lastStepAtRef = useRef(0);
  const stepTimestampsRef = useRef<number[]>([]);
  const rollingPeakRef = useRef(0);
  const lastUiCommitRef = useRef(0);

  const resetMotionCounters = useCallback(() => {
    setStepsCount(0);
    setCadenceSpm(0);
    setPeakAccelMps2(0);
    rollingPeakRef.current = 0;
    stepTimestampsRef.current = [];
  }, []);

  const requestMotionPermission = useCallback(async (): Promise<boolean> => {
    if (!isMotionSupported) {
      setPermissionState('unsupported');
      return false;
    }
    const dm = window.DeviceMotionEvent as DeviceMotionConstructorWithPerm;
    if (typeof dm.requestPermission === 'function') {
      try {
        const res = await dm.requestPermission();
        const granted = res === 'granted';
        setPermissionState(granted ? 'granted' : 'denied');
        const dor = window.DeviceOrientationEvent as DeviceOrientationConstructorWithPerm | undefined;
        if (granted && dor && typeof dor.requestPermission === 'function') {
          try {
            await dor.requestPermission();
          } catch {
            // Optional orientation compass permission
          }
        }
        return granted;
      } catch {
        setPermissionState('denied');
        return false;
      }
    }
    setPermissionState('granted');
    return true;
  }, [isMotionSupported]);

  useEffect(() => {
    if (!enabled || !isMotionSupported || permissionState !== 'granted') {
      setActive(false);
      return;
    }

    const onDeviceMotion = (event: DeviceMotionEvent) => {
      const now = performance.now();
      let ax = event.acceleration?.x ?? null;
      let ay = event.acceleration?.y ?? null;
      let az = event.acceleration?.z ?? null;

      if (ax === null || ay === null || az === null) {
        const g = event.accelerationIncludingGravity;
        if (!g || g.x === null || g.y === null || g.z === null) return;
        // High-pass low-frequency gravity filter
        const alpha = 0.82;
        gravityRef.current.x = alpha * gravityRef.current.x + (1 - alpha) * g.x;
        gravityRef.current.y = alpha * gravityRef.current.y + (1 - alpha) * g.y;
        gravityRef.current.z = alpha * gravityRef.current.z + (1 - alpha) * g.z;
        ax = g.x - gravityRef.current.x;
        ay = g.y - gravityRef.current.y;
        az = g.z - gravityRef.current.z;
      }

      const rawMag = Math.sqrt(ax * ax + ay * ay + az * az);
      // Filter sub-0.25 m/s^2 sensor noise floor
      const cleanMag = rawMag < 0.25 ? 0 : Number(rawMag.toFixed(2));
      const smoothed = prevMagRef.current * 0.45 + cleanMag * 0.55;

      rollingPeakRef.current = Math.max(rollingPeakRef.current * 0.94, smoothed);

      // Step / movement impulse peak detector (thresholds tuned for hand/pocket motion)
      if (smoothed > 1.35 && prevMagRef.current <= 1.35) {
        risingRef.current = true;
      } else if (risingRef.current && smoothed < prevMagRef.current && prevMagRef.current >= 1.55) {
        risingRef.current = false;
        if (now - lastStepAtRef.current >= 270) {
          lastStepAtRef.current = now;
          setStepsCount((c) => c + 1);
          setLastMovementAtMs(Date.now());
          const recent = [...stepTimestampsRef.current.filter((t) => now - t <= 10000), now];
          stepTimestampsRef.current = recent;
          if (recent.length >= 2) {
            const spanSec = Math.max(1, (recent[recent.length - 1] - recent[0]) / 1000);
            setCadenceSpm(Math.round(((recent.length - 1) / spanSec) * 60));
          }
        }
      } else if (smoothed < 0.8) {
        risingRef.current = false;
      }

      if (smoothed >= 0.75) {
        setLastMovementAtMs(Date.now());
      }

      prevMagRef.current = smoothed;
      setActive(true);

      // Throttle React state updates to ~15Hz for smooth responsive meters
      if (now - lastUiCommitRef.current >= 65) {
        lastUiCommitRef.current = now;
        setLinearAccelMps2(Number(smoothed.toFixed(1)));
        setPeakAccelMps2(Number(rollingPeakRef.current.toFixed(1)));
        const recent = stepTimestampsRef.current.filter((t) => now - t <= 6000);
        if (recent.length < 2) {
          setCadenceSpm(0);
        }
      }
    };

    const onOrientation = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
        setCompassHeadingDeg(Math.round(webkitHeading));
      } else if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
        setCompassHeadingDeg(Math.round((360 - event.alpha) % 360));
      }
    };

    window.addEventListener('devicemotion', onDeviceMotion);
    window.addEventListener('deviceorientation', onOrientation);

    const decayId = window.setInterval(() => {
      rollingPeakRef.current *= 0.85;
      if (rollingPeakRef.current < 0.2) rollingPeakRef.current = 0;
      setPeakAccelMps2(Number(rollingPeakRef.current.toFixed(1)));
      const now = performance.now();
      if (now - lastStepAtRef.current > 2500) {
        setCadenceSpm(0);
        setLinearAccelMps2((v) => (v > 0.2 ? Number((v * 0.5).toFixed(1)) : 0));
      }
    }, 500);

    return () => {
      window.removeEventListener('devicemotion', onDeviceMotion);
      window.removeEventListener('deviceorientation', onOrientation);
      window.clearInterval(decayId);
    };
  }, [enabled, isMotionSupported, permissionState]);

  const motionLevel: MotionActivityLevel =
    cadenceSpm >= 85 || peakAccelMps2 >= 3.2
      ? 'active'
      : cadenceSpm > 0 || peakAccelMps2 >= 0.9
        ? 'walking'
        : 'stationary';

  return {
    supported: isMotionSupported,
    permissionState,
    active,
    linearAccelMps2,
    peakAccelMps2,
    stepsCount,
    cadenceSpm,
    compassHeadingDeg,
    motionLevel,
    lastMovementAtMs,
    requestMotionPermission,
    resetMotionCounters,
  };
}
