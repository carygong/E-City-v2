import {
  DrawingUtils,
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import type { ExerciseType, TargetUnit } from '../types/civic';

export interface LimbMetrics {
  detected: boolean;
  primaryMetricLabel: string;
  primaryAngleDeg: number | null;
  stage: 'ready' | 'active_peak' | 'no_pose';
  incrementAmount: number;
  limbsTrackedCount: number;
  formScore: number;
  confidencePct: number;
  phaseProgressPct: number;
  coachingHint: string;
}

export interface LimbTrackerState {
  phase: 'ready' | 'active_peak';
  lastRepAt: number;
  lastSecondTickAt: number;
  activeHighKneeSide: 'left' | 'right' | null;
  smoothedLandmarks?: NormalizedLandmark[];
  peakFrames?: number;
  readyFrames?: number;
  plankIntervalAnchorAt?: number;
}

let sharedLandmarkerPromise: Promise<PoseLandmarker> | null = null;

export function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!sharedLandmarkerPromise) {
    sharedLandmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe-wasm');
      return PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/pose_landmarker_lite.task',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    })().catch((err) => {
      sharedLandmarkerPromise = null;
      throw err;
    });
  }
  return sharedLandmarkerPromise;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function mapRangePct(value: number, fromMin: number, fromMax: number): number {
  if (fromMax === fromMin) return 0;
  return clampPct(((value - fromMin) / (fromMax - fromMin)) * 100);
}

function angleDegrees(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark
): number {
  const rad =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let deg = Math.abs((rad * 180) / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return Math.round(deg);
}

function isVisible(lm: NormalizedLandmark | undefined, minVis = 0.42): boolean {
  if (!lm) return false;
  return (lm.visibility ?? 1) >= minVis;
}

/**
 * Applies temporal Exponential Moving Average (EMA) smoothing across frames
 * with outlier clamping so sudden detection jitter does not trigger false reps.
 */
function smoothPoseLandmarks(
  raw: NormalizedLandmark[],
  state: LimbTrackerState
): NormalizedLandmark[] {
  const prev = state.smoothedLandmarks;
  if (!prev || prev.length !== raw.length) {
    const cloned = raw.map((lm) => ({ ...lm }));
    state.smoothedLandmarks = cloned;
    return cloned;
  }

  const alpha = 0.48;
  const maxJumpPerFrame = 0.24;
  const smoothed = raw.map((lm, idx) => {
    const p = prev[idx];
    const vis = lm.visibility ?? 1;
    // Low-visibility landmarks inherit more stability from previous frame
    const effectiveAlpha = vis >= 0.45 ? alpha : 0.2;
    const dx = Math.max(-maxJumpPerFrame, Math.min(maxJumpPerFrame, lm.x - p.x));
    const dy = Math.max(-maxJumpPerFrame, Math.min(maxJumpPerFrame, lm.y - p.y));
    const dz = (lm.z ?? 0) - (p.z ?? 0);

    return {
      x: p.x + dx * effectiveAlpha,
      y: p.y + dy * effectiveAlpha,
      z: (p.z ?? 0) + dz * effectiveAlpha,
      visibility:
        p.visibility !== undefined && lm.visibility !== undefined
          ? p.visibility * 0.5 + lm.visibility * 0.5
          : lm.visibility ?? p.visibility ?? 1,
    };
  });

  state.smoothedLandmarks = smoothed;
  return smoothed;
}

export function drawLimbOverlay(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  stage: 'ready' | 'active_peak' | 'no_pose'
) {
  const drawingUtils = new DrawingUtils(ctx);
  const lineColor = stage === 'active_peak' ? '#22C55E' : '#38BDF8';

  drawingUtils.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS, {
    color: lineColor,
    lineWidth: 3.5,
  });

  const limbIndices = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const highConfJoints = limbIndices
    .map((idx) => landmarks[idx])
    .filter((lm): lm is NormalizedLandmark => Boolean(lm && isVisible(lm, 0.5)));
  const lowConfJoints = limbIndices
    .map((idx) => landmarks[idx])
    .filter((lm): lm is NormalizedLandmark => Boolean(lm && isVisible(lm, 0.25) && !isVisible(lm, 0.5)));

  if (highConfJoints.length > 0) {
    drawingUtils.drawLandmarks(highConfJoints, {
      color: '#FFFFFF',
      fillColor: stage === 'active_peak' ? '#16A34A' : '#2563EB',
      radius: 5,
      lineWidth: 2,
    });
  }

  if (lowConfJoints.length > 0) {
    drawingUtils.drawLandmarks(lowConfJoints, {
      color: '#FEF3C7',
      fillColor: '#F59E0B',
      radius: 3.5,
      lineWidth: 1.5,
    });
  }
}

export function evaluateLimbExercise(
  rawLandmarks: NormalizedLandmark[] | undefined,
  exerciseType: ExerciseType,
  targetMode: TargetUnit,
  state: LimbTrackerState
): LimbMetrics {
  if (!rawLandmarks || rawLandmarks.length < 29) {
    state.smoothedLandmarks = undefined;
    state.peakFrames = 0;
    state.readyFrames = 0;
    return {
      detected: false,
      primaryMetricLabel: 'Waiting for full limbs in frame',
      primaryAngleDeg: null,
      stage: 'no_pose',
      incrementAmount: 0,
      limbsTrackedCount: 0,
      formScore: 0,
      confidencePct: 0,
      phaseProgressPct: 0,
      coachingHint: 'Step into camera view so your shoulders, hips, and limbs are visible.',
    };
  }

  const landmarks = smoothPoseLandmarks(rawLandmarks, state);
  const limbIndices = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const limbJoints = limbIndices.map((i) => landmarks[i]);
  const limbsTrackedCount = limbJoints.filter((lm) => isVisible(lm, 0.42)).length;
  const avgVis =
    limbJoints.reduce((sum, lm) => sum + Math.max(0, Math.min(1, lm?.visibility ?? 0.5)), 0) /
    limbIndices.length;
  const confidencePct = clampPct(avgVis * 100);

  const now = performance.now();
  const minCycleMs = 340;
  const requiredHysteresisFrames = 2;

  const maybeTimeTick = (isActiveForm: boolean): number => {
    if (targetMode !== 'seconds' || !isActiveForm) {
      if (!isActiveForm) state.lastSecondTickAt = 0;
      return 0;
    }
    if (state.lastSecondTickAt === 0) {
      state.lastSecondTickAt = now;
      return 0;
    }
    if (now - state.lastSecondTickAt >= 1000) {
      state.lastSecondTickAt = now;
      return 1;
    }
    return 0;
  };

  const applyRepHysteresis = (atPeak: boolean, atReady: boolean): number => {
    if (atPeak) {
      state.peakFrames = (state.peakFrames ?? 0) + 1;
      state.readyFrames = 0;
      if (state.phase === 'ready' && state.peakFrames >= requiredHysteresisFrames) {
        state.phase = 'active_peak';
      }
      return 0;
    }

    if (atReady) {
      state.readyFrames = (state.readyFrames ?? 0) + 1;
      state.peakFrames = 0;
      if (
        state.phase === 'active_peak' &&
        state.readyFrames >= requiredHysteresisFrames &&
        now - state.lastRepAt >= minCycleMs
      ) {
        state.phase = 'ready';
        state.lastRepAt = now;
        return 1;
      }
      return 0;
    }

    // Mid-transition zone: dampen counters slightly without wiping immediately
    state.peakFrames = Math.max(0, (state.peakFrames ?? 0) - 1);
    state.readyFrames = Math.max(0, (state.readyFrames ?? 0) - 1);
    return 0;
  };

  // 1. PUSH-UPS
  if (exerciseType === 'pushups') {
    const lVis = isVisible(landmarks[11]) && isVisible(landmarks[13]) && isVisible(landmarks[15]);
    const rVis = isVisible(landmarks[12]) && isVisible(landmarks[14]) && isVisible(landmarks[16]);

    if (!lVis && !rVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Show shoulders, elbows & wrists',
        primaryAngleDeg: null,
        stage: state.phase,
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Angle the camera from the side or 45° front so your arms stay visible.',
      };
    }

    const angles: number[] = [];
    if (lVis) angles.push(angleDegrees(landmarks[11], landmarks[13], landmarks[15]));
    if (rVis) angles.push(angleDegrees(landmarks[12], landmarks[14], landmarks[16]));
    const elbowAngle = Math.round(angles.reduce((a, b) => a + b, 0) / angles.length);
    const symmetryPenalty = angles.length === 2 ? Math.min(20, Math.abs(angles[0] - angles[1]) * 0.5) : 0;

    // Optional torso-hip alignment verification when hips & knees/ankles are in view
    let torsoAligned = true;
    if (isVisible(landmarks[11]) && isVisible(landmarks[23]) && isVisible(landmarks[25])) {
      const hipAngle = angleDegrees(landmarks[11], landmarks[23], landmarks[25]);
      torsoAligned = hipAngle >= 135;
    }

    const phaseProgressPct = mapRangePct(elbowAngle, 160, 92);
    const atBottom = elbowAngle <= 102 && torsoAligned;
    const atTop = elbowAngle >= 146;

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      const holding = elbowAngle >= 55 && elbowAngle <= 176 && torsoAligned;
      state.phase = holding ? 'active_peak' : 'ready';
      incrementAmount = maybeTimeTick(holding);
    } else {
      incrementAmount = applyRepHysteresis(atBottom, atTop);
    }

    const formScore = clampPct(
      (torsoAligned ? 88 : 55) + (confidencePct >= 65 ? 12 : 4) - symmetryPenalty
    );
    const coachingHint = !torsoAligned
      ? 'Keep your hips in a straight plank line with your shoulders.'
      : atBottom
        ? 'Great depth! Push cleanly back to full arm extension.'
        : state.phase === 'active_peak'
          ? 'Extend elbows completely at the top to finish the rep.'
          : 'Lower your chest steadily until elbows bend near 90°.';

    return {
      detected: true,
      primaryMetricLabel: `Elbow angle: ${elbowAngle}°`,
      primaryAngleDeg: elbowAngle,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 2. SQUATS
  if (exerciseType === 'squats') {
    const lVis = isVisible(landmarks[23]) && isVisible(landmarks[25]) && isVisible(landmarks[27]);
    const rVis = isVisible(landmarks[24]) && isVisible(landmarks[26]) && isVisible(landmarks[28]);

    if (!lVis && !rVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Show hips, knees & ankles',
        primaryAngleDeg: null,
        stage: state.phase,
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Step back 1–2 steps so both knees and ankles fit inside the frame.',
      };
    }

    const angles: number[] = [];
    if (lVis) angles.push(angleDegrees(landmarks[23], landmarks[25], landmarks[27]));
    if (rVis) angles.push(angleDegrees(landmarks[24], landmarks[26], landmarks[28]));
    const kneeAngle = Math.round(angles.reduce((a, b) => a + b, 0) / angles.length);
    const symmetryDiff = angles.length === 2 ? Math.abs(angles[0] - angles[1]) : 0;
    const phaseProgressPct = mapRangePct(kneeAngle, 168, 102);

    const atBottom = kneeAngle <= 118;
    const atTop = kneeAngle >= 158;

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      const squatting = kneeAngle <= 142;
      state.phase = squatting ? 'active_peak' : 'ready';
      incrementAmount = maybeTimeTick(squatting);
    } else {
      incrementAmount = applyRepHysteresis(atBottom, atTop);
    }

    const formScore = clampPct(92 + (confidencePct >= 65 ? 8 : 0) - Math.min(24, symmetryDiff * 0.6));
    const coachingHint =
      symmetryDiff > 24
        ? 'Balance weight evenly across both legs as you descend.'
        : atBottom
          ? 'Strong squat depth! Stand tall to lock in the rep.'
          : state.phase === 'active_peak'
            ? 'Drive hips upright to full standing posture.'
            : 'Sit hips back and bend knees toward parallel.';

    return {
      detected: true,
      primaryMetricLabel: `Knee angle: ${kneeAngle}°`,
      primaryAngleDeg: kneeAngle,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 3. HIGH KNEES
  if (exerciseType === 'high_knees') {
    const lVis = isVisible(landmarks[23]) && isVisible(landmarks[25]) && isVisible(landmarks[27]);
    const rVis = isVisible(landmarks[24]) && isVisible(landmarks[26]) && isVisible(landmarks[28]);

    if (!lVis && !rVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Show hips, knees & ankles',
        primaryAngleDeg: null,
        stage: state.phase,
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Step back so your hips and knees are clearly tracked in frame.',
      };
    }

    const lHip = landmarks[23];
    const rHip = landmarks[24];
    const lKnee = landmarks[25];
    const rKnee = landmarks[26];
    const lAnkle = landmarks[27];
    const rAnkle = landmarks[28];

    const lLegSpan = lVis ? Math.max(0.12, Math.abs(lAnkle.y - lHip.y)) : 0.25;
    const rLegSpan = rVis ? Math.max(0.12, Math.abs(rAnkle.y - rHip.y)) : 0.25;

    // Higher value means knee lifted closer to or above hip height
    const lLiftRatio = lVis ? clampPct(((lHip.y + lLegSpan * 0.42 - lKnee.y) / (lLegSpan * 0.5)) * 100) : 0;
    const rLiftRatio = rVis ? clampPct(((rHip.y + rLegSpan * 0.42 - rKnee.y) / (rLegSpan * 0.5)) * 100) : 0;

    const lKneeAngle = lVis ? angleDegrees(lHip, lKnee, lAnkle) : 175;
    const rKneeAngle = rVis ? angleDegrees(rHip, rKnee, rAnkle) : 175;

    const leftUp = lVis && (lKnee.y <= lHip.y + lLegSpan * 0.14 || lKneeAngle <= 105);
    const rightUp = rVis && (rKnee.y <= rHip.y + rLegSpan * 0.14 || rKneeAngle <= 105);
    const peakRatio = Math.max(lLiftRatio, rLiftRatio);
    const minKneeAngle = Math.min(lKneeAngle, rKneeAngle);

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      const runningHigh = leftUp || rightUp;
      state.phase = runningHigh ? 'active_peak' : 'ready';
      incrementAmount = maybeTimeTick(runningHigh);
    } else {
      const currentSide: 'left' | 'right' | null =
        leftUp && (!rightUp || lKnee.y <= rKnee.y)
          ? 'left'
          : rightUp
            ? 'right'
            : null;

      if (currentSide) {
        state.peakFrames = (state.peakFrames ?? 0) + 1;
        state.readyFrames = 0;
        if (state.peakFrames >= requiredHysteresisFrames) {
          if (state.phase === 'ready') {
            state.phase = 'active_peak';
            state.activeHighKneeSide = currentSide;
          } else if (
            state.activeHighKneeSide &&
            state.activeHighKneeSide !== currentSide &&
            now - state.lastRepAt >= 280
          ) {
            // Direct crisp side-to-side high-knee switch counts the completed drive
            state.activeHighKneeSide = currentSide;
            state.lastRepAt = now;
            incrementAmount = 1;
          }
        }
      } else {
        state.readyFrames = (state.readyFrames ?? 0) + 1;
        state.peakFrames = 0;
        if (
          state.phase === 'active_peak' &&
          state.readyFrames >= requiredHysteresisFrames &&
          now - state.lastRepAt >= 280
        ) {
          state.phase = 'ready';
          state.activeHighKneeSide = null;
          state.lastRepAt = now;
          incrementAmount = 1;
        }
      }
    }

    const formScore = clampPct(65 + peakRatio * 0.35);
    const coachingHint =
      leftUp || rightUp
        ? 'Nice knee drive! Alternate rapidly to the opposite leg.'
        : 'Drive each knee up toward hip height while pumping arms.';

    return {
      detected: true,
      primaryMetricLabel: `Knee lift: ${peakRatio}% (${minKneeAngle}°)`,
      primaryAngleDeg: minKneeAngle,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct: peakRatio,
      coachingHint,
    };
  }

  // 4. LUNGES
  if (exerciseType === 'lunges') {
    const lVis = isVisible(landmarks[23]) && isVisible(landmarks[25]) && isVisible(landmarks[27]);
    const rVis = isVisible(landmarks[24]) && isVisible(landmarks[26]) && isVisible(landmarks[28]);

    if (!lVis || !rVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Keep both legs visible in frame',
        primaryAngleDeg: null,
        stage: state.phase,
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Stand at a slight diagonal angle so both front and rear knees are tracked.',
      };
    }

    const lKneeDeg = angleDegrees(landmarks[23], landmarks[25], landmarks[27]);
    const rKneeDeg = angleDegrees(landmarks[24], landmarks[26], landmarks[28]);
    const leadKneeDeg = Math.min(lKneeDeg, rKneeDeg);
    const trailKneeDeg = Math.max(lKneeDeg, rKneeDeg);

    // Split stance check (staggered ankles vertically/horizontally)
    const ankleSpread =
      Math.abs(landmarks[27].x - landmarks[28].x) + Math.abs(landmarks[27].y - landmarks[28].y);
    const splitStance = ankleSpread >= 0.09;

    const phaseProgressPct = mapRangePct(leadKneeDeg, 166, 98);
    const atBottom = leadKneeDeg <= 122 && trailKneeDeg <= 146 && splitStance;
    const atTop = lKneeDeg >= 156 && rKneeDeg >= 156;

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      const holdingLunge = leadKneeDeg <= 136 && splitStance;
      state.phase = holdingLunge ? 'active_peak' : 'ready';
      incrementAmount = maybeTimeTick(holdingLunge);
    } else {
      incrementAmount = applyRepHysteresis(atBottom, atTop);
    }

    const formScore = clampPct(
      (splitStance ? 86 : 62) + (confidencePct >= 65 ? 14 : 6) - (leadKneeDeg < 75 ? 10 : 0)
    );
    const coachingHint = !splitStance
      ? 'Step one foot forward into a split stance before dropping down.'
      : atBottom
        ? 'Solid 90° lunge! Press through your front heel to stand.'
        : state.phase === 'active_peak'
          ? 'Return both legs upright to finish this lunge.'
          : 'Drop your back knee cleanly toward the floor with torso upright.';

    return {
      detected: true,
      primaryMetricLabel: `Lead knee: ${leadKneeDeg}°`,
      primaryAngleDeg: leadKneeDeg,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 5. PLANK HOLD
  if (exerciseType === 'plank_hold') {
    const lBodyVis = isVisible(landmarks[11]) && isVisible(landmarks[23]) && (isVisible(landmarks[27]) || isVisible(landmarks[25]));
    const rBodyVis = isVisible(landmarks[12]) && isVisible(landmarks[24]) && (isVisible(landmarks[28]) || isVisible(landmarks[26]));

    if (!lBodyVis && !rBodyVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Show shoulders, hips & legs from side',
        primaryAngleDeg: null,
        stage: 'ready',
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Place camera to the side so your shoulder-hip-ankle line stays in frame.',
      };
    }

    const bodyAngles: number[] = [];
    const slopes: number[] = [];

    if (lBodyVis) {
      const endJoint = isVisible(landmarks[27]) ? landmarks[27] : landmarks[25];
      bodyAngles.push(angleDegrees(landmarks[11], landmarks[23], endJoint));
      const dx = Math.max(0.05, Math.abs(landmarks[11].x - landmarks[23].x));
      slopes.push(Math.abs(landmarks[11].y - landmarks[23].y) / dx);
    }
    if (rBodyVis) {
      const endJoint = isVisible(landmarks[28]) ? landmarks[28] : landmarks[26];
      bodyAngles.push(angleDegrees(landmarks[12], landmarks[24], endJoint));
      const dx = Math.max(0.05, Math.abs(landmarks[12].x - landmarks[24].x));
      slopes.push(Math.abs(landmarks[12].y - landmarks[24].y) / dx);
    }

    const bodyLineDeg = Math.round(bodyAngles.reduce((a, b) => a + b, 0) / bodyAngles.length);
    const torsoSlope = slopes.reduce((a, b) => a + b, 0) / slopes.length;
    const isHorizontal = torsoSlope <= 0.72;
    const straightLine = bodyLineDeg >= 150;
    const holdingCleanPlank = isHorizontal && straightLine;

    state.phase = holdingCleanPlank ? 'active_peak' : 'ready';

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      incrementAmount = maybeTimeTick(holdingCleanPlank);
    } else {
      // In reps mode, every 3 seconds of clean plank hold equals 1 completed interval rep
      if (holdingCleanPlank) {
        if (!state.plankIntervalAnchorAt) {
          state.plankIntervalAnchorAt = now;
        } else if (now - state.plankIntervalAnchorAt >= 3000) {
          state.plankIntervalAnchorAt = now;
          incrementAmount = 1;
        }
      } else {
        state.plankIntervalAnchorAt = undefined;
      }
    }

    const formScore = clampPct(
      (isHorizontal ? 50 : 20) + mapRangePct(bodyLineDeg, 125, 178) * 0.5
    );
    const phaseProgressPct =
      targetMode === 'reps' && holdingCleanPlank && state.plankIntervalAnchorAt
        ? clampPct(((now - state.plankIntervalAnchorAt) / 3000) * 100)
        : mapRangePct(bodyLineDeg, 130, 176);

    const coachingHint = !isHorizontal
      ? 'Get into a horizontal plank position facing sideways to the camera.'
      : !straightLine
        ? 'Engage your core — avoid sagging or piking your hips.'
        : 'Rock-solid plank alignment! Keep breathing steadily.';

    return {
      detected: true,
      primaryMetricLabel: `Body line: ${bodyLineDeg}°`,
      primaryAngleDeg: bodyLineDeg,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 6. BURPEES
  if (exerciseType === 'burpees') {
    const lBody = isVisible(landmarks[11]) && isVisible(landmarks[23]) && isVisible(landmarks[25]);
    const rBody = isVisible(landmarks[12]) && isVisible(landmarks[24]) && isVisible(landmarks[26]);

    if (!lBody && !rBody) {
      return {
        detected: true,
        primaryMetricLabel: 'Show full body in frame',
        primaryAngleDeg: null,
        stage: state.phase,
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Step back so your shoulders, hips, and knees stay visible from standing to plank.',
      };
    }

    const kneeAngles: number[] = [];
    if (lBody && isVisible(landmarks[27])) kneeAngles.push(angleDegrees(landmarks[23], landmarks[25], landmarks[27]));
    if (rBody && isVisible(landmarks[28])) kneeAngles.push(angleDegrees(landmarks[24], landmarks[26], landmarks[28]));
    const kneeAngle = kneeAngles.length
      ? Math.round(kneeAngles.reduce((a, b) => a + b, 0) / kneeAngles.length)
      : 160;

    const shoulderY = lBody && rBody ? (landmarks[11].y + landmarks[12].y) / 2 : lBody ? landmarks[11].y : landmarks[12].y;
    const hipY = lBody && rBody ? (landmarks[23].y + landmarks[24].y) / 2 : lBody ? landmarks[23].y : landmarks[24].y;
    const shoulderX = lBody && rBody ? (landmarks[11].x + landmarks[12].x) / 2 : lBody ? landmarks[11].x : landmarks[12].x;
    const hipX = lBody && rBody ? (landmarks[23].x + landmarks[24].x) / 2 : lBody ? landmarks[23].x : landmarks[24].x;

    const torsoVerticalDrop = Math.max(0, hipY - shoulderY);
    const torsoHorizontalSpan = Math.abs(hipX - shoulderX);
    const isPlankOrDrop = torsoVerticalDrop <= 0.16 || (torsoHorizontalSpan > torsoVerticalDrop * 1.15 && hipY >= 0.45);
    const isStandingTall = torsoVerticalDrop >= 0.18 && kneeAngle >= 146;

    const phaseProgressPct = isPlankOrDrop
      ? 100
      : mapRangePct(torsoVerticalDrop, 0.28, 0.12);

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      const moving = isPlankOrDrop || kneeAngle <= 135;
      state.phase = moving ? 'active_peak' : 'ready';
      incrementAmount = maybeTimeTick(moving);
    } else {
      incrementAmount = applyRepHysteresis(isPlankOrDrop, isStandingTall);
    }

    const formScore = clampPct(82 + (confidencePct >= 60 ? 14 : 5));
    const coachingHint = isPlankOrDrop
      ? 'Great drop! Snap feet forward and jump or stand tall to complete the burpee.'
      : state.phase === 'active_peak'
        ? 'Drive straight up to full standing posture.'
        : 'Squat down, kick back to plank, and spring back upright.';

    return {
      detected: true,
      primaryMetricLabel: isPlankOrDrop ? 'Plank Drop' : `Knee angle: ${kneeAngle}°`,
      primaryAngleDeg: kneeAngle,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 7. MOUNTAIN CLIMBERS
  if (exerciseType === 'mountain_climbers') {
    const lVis = isVisible(landmarks[11]) && isVisible(landmarks[23]) && isVisible(landmarks[25]) && isVisible(landmarks[27]);
    const rVis = isVisible(landmarks[12]) && isVisible(landmarks[24]) && isVisible(landmarks[26]) && isVisible(landmarks[28]);

    if (!lVis && !rVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Show side plank & knees',
        primaryAngleDeg: null,
        stage: state.phase,
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Place the camera to the side so your plank torso and driving knees are visible.',
      };
    }

    const lKneeDeg = lVis ? angleDegrees(landmarks[23], landmarks[25], landmarks[27]) : 170;
    const rKneeDeg = rVis ? angleDegrees(landmarks[24], landmarks[26], landmarks[28]) : 170;
    const minKneeDeg = Math.min(lKneeDeg, rKneeDeg);

    const shoulderY = lVis && rVis ? (landmarks[11].y + landmarks[12].y) / 2 : lVis ? landmarks[11].y : landmarks[12].y;
    const hipY = lVis && rVis ? (landmarks[23].y + landmarks[24].y) / 2 : lVis ? landmarks[23].y : landmarks[24].y;
    const inPlankLevel = Math.abs(hipY - shoulderY) <= 0.24;

    const leftDrive = lVis && inPlankLevel && lKneeDeg <= 118;
    const rightDrive = rVis && inPlankLevel && rKneeDeg <= 118;
    const phaseProgressPct = mapRangePct(minKneeDeg, 168, 86);

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      const driving = leftDrive || rightDrive;
      state.phase = driving ? 'active_peak' : 'ready';
      incrementAmount = maybeTimeTick(driving);
    } else {
      const currentSide: 'left' | 'right' | null =
        leftDrive && (!rightDrive || lKneeDeg <= rKneeDeg)
          ? 'left'
          : rightDrive
            ? 'right'
            : null;

      if (currentSide) {
        state.peakFrames = (state.peakFrames ?? 0) + 1;
        state.readyFrames = 0;
        if (state.peakFrames >= requiredHysteresisFrames) {
          if (state.phase === 'ready') {
            state.phase = 'active_peak';
            state.activeHighKneeSide = currentSide;
          } else if (
            state.activeHighKneeSide &&
            state.activeHighKneeSide !== currentSide &&
            now - state.lastRepAt >= 260
          ) {
            state.activeHighKneeSide = currentSide;
            state.lastRepAt = now;
            incrementAmount = 1;
          }
        }
      } else {
        state.readyFrames = (state.readyFrames ?? 0) + 1;
        state.peakFrames = 0;
        if (
          state.phase === 'active_peak' &&
          state.readyFrames >= requiredHysteresisFrames &&
          now - state.lastRepAt >= 260
        ) {
          state.phase = 'ready';
          state.activeHighKneeSide = null;
          state.lastRepAt = now;
          incrementAmount = 1;
        }
      }
    }

    const formScore = clampPct((inPlankLevel ? 72 : 45) + phaseProgressPct * 0.28);
    const coachingHint = !inPlankLevel
      ? 'Drop into a flat plank position facing sideways to the camera.'
      : leftDrive || rightDrive
        ? 'Crisp knee drive! Switch quickly to the opposite leg.'
        : 'Keep hips steady in plank and drive alternating knees toward chest.';

    return {
      detected: true,
      primaryMetricLabel: `Drive knee: ${minKneeDeg}°`,
      primaryAngleDeg: minKneeDeg,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 8. SIT-UPS
  if (exerciseType === 'situps') {
    const lVis = isVisible(landmarks[11]) && isVisible(landmarks[23]) && isVisible(landmarks[25]);
    const rVis = isVisible(landmarks[12]) && isVisible(landmarks[24]) && isVisible(landmarks[26]);

    if (!lVis && !rVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Show torso, hips & knees from side',
        primaryAngleDeg: null,
        stage: state.phase,
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Position the camera to your side so your torso and bent knees stay in view.',
      };
    }

    const hipAngles: number[] = [];
    if (lVis) hipAngles.push(angleDegrees(landmarks[11], landmarks[23], landmarks[25]));
    if (rVis) hipAngles.push(angleDegrees(landmarks[12], landmarks[24], landmarks[26]));
    const hipAngle = Math.round(hipAngles.reduce((a, b) => a + b, 0) / hipAngles.length);

    const phaseProgressPct = mapRangePct(hipAngle, 130, 68);
    const atTop = hipAngle <= 84;
    const atBottom = hipAngle >= 116;

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      const crunchHold = hipAngle <= 96;
      state.phase = crunchHold ? 'active_peak' : 'ready';
      incrementAmount = maybeTimeTick(crunchHold);
    } else {
      incrementAmount = applyRepHysteresis(atTop, atBottom);
    }

    const formScore = clampPct(84 + (confidencePct >= 60 ? 16 : 6));
    const coachingHint = atTop
      ? 'Full sit-up peak! Lower your shoulder blades back down smoothly.'
      : state.phase === 'active_peak'
        ? 'Lower torso back down with control to finish the rep.'
        : 'Curl your torso up cleanly toward your bent knees.';

    return {
      detected: true,
      primaryMetricLabel: `Torso angle: ${hipAngle}°`,
      primaryAngleDeg: hipAngle,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 9. WALL SIT
  if (exerciseType === 'wall_sit') {
    const lVis = isVisible(landmarks[23]) && isVisible(landmarks[25]) && isVisible(landmarks[27]);
    const rVis = isVisible(landmarks[24]) && isVisible(landmarks[26]) && isVisible(landmarks[28]);

    if (!lVis && !rVis) {
      return {
        detected: true,
        primaryMetricLabel: 'Show hips, knees & ankles',
        primaryAngleDeg: null,
        stage: 'ready',
        incrementAmount: 0,
        limbsTrackedCount,
        formScore: Math.round(confidencePct * 0.4),
        confidencePct,
        phaseProgressPct: 0,
        coachingHint: 'Angle the camera from the side so your 90° knee bend and upright back show clearly.',
      };
    }

    const angles: number[] = [];
    if (lVis) angles.push(angleDegrees(landmarks[23], landmarks[25], landmarks[27]));
    if (rVis) angles.push(angleDegrees(landmarks[24], landmarks[26], landmarks[28]));
    const kneeAngle = Math.round(angles.reduce((a, b) => a + b, 0) / angles.length);

    const shouldersUp =
      (isVisible(landmarks[11]) && isVisible(landmarks[23]) && landmarks[11].y < landmarks[23].y - 0.06) ||
      (isVisible(landmarks[12]) && isVisible(landmarks[24]) && landmarks[12].y < landmarks[24].y - 0.06) ||
      (!isVisible(landmarks[11]) && !isVisible(landmarks[12]));

    const holdingWallSit = kneeAngle >= 68 && kneeAngle <= 132 && shouldersUp;
    state.phase = holdingWallSit ? 'active_peak' : 'ready';

    let incrementAmount = 0;
    if (targetMode === 'seconds') {
      incrementAmount = maybeTimeTick(holdingWallSit);
    } else {
      if (holdingWallSit) {
        if (!state.plankIntervalAnchorAt) {
          state.plankIntervalAnchorAt = now;
        } else if (now - state.plankIntervalAnchorAt >= 3000) {
          state.plankIntervalAnchorAt = now;
          incrementAmount = 1;
        }
      } else {
        state.plankIntervalAnchorAt = undefined;
      }
    }

    const distFrom90 = Math.abs(kneeAngle - 95);
    const formScore = clampPct((holdingWallSit ? 96 : 52) - Math.min(30, distFrom90 * 0.5));
    const phaseProgressPct =
      targetMode === 'reps' && holdingWallSit && state.plankIntervalAnchorAt
        ? clampPct(((now - state.plankIntervalAnchorAt) / 3000) * 100)
        : mapRangePct(kneeAngle, 165, 92);

    const coachingHint = !shouldersUp
      ? 'Keep your back flat and upright against the wall.'
      : kneeAngle > 132
        ? 'Slide your hips lower until thighs approach parallel (90°).'
        : 'Steady 90° wall sit hold! Keep breathing through the burn.';

    return {
      detected: true,
      primaryMetricLabel: `Knee angle: ${kneeAngle}°`,
      primaryAngleDeg: kneeAngle,
      stage: state.phase,
      incrementAmount,
      limbsTrackedCount,
      formScore,
      confidencePct,
      phaseProgressPct,
      coachingHint,
    };
  }

  // 10. JUMPING JACKS (Default)
  const lShoulder = landmarks[11];
  const rShoulder = landmarks[12];
  const lWrist = landmarks[15];
  const rWrist = landmarks[16];
  const lHip = landmarks[23];
  const rHip = landmarks[24];
  const lAnkle = landmarks[27];
  const rAnkle = landmarks[28];

  const armsVisible =
    isVisible(lShoulder) && isVisible(rShoulder) && isVisible(lWrist) && isVisible(rWrist);

  if (!armsVisible) {
    return {
      detected: true,
      primaryMetricLabel: 'Keep shoulders & hands visible',
      primaryAngleDeg: null,
      stage: state.phase,
      incrementAmount: 0,
      limbsTrackedCount,
      formScore: Math.round(confidencePct * 0.4),
      confidencePct,
      phaseProgressPct: 0,
      coachingHint: 'Face the camera directly with your arms and shoulders clearly visible.',
    };
  }

  const shoulderWidth = Math.max(0.06, Math.abs(lShoulder.x - rShoulder.x));
  const avgWristY = (lWrist.y + rWrist.y) / 2;
  const avgShoulderY = (lShoulder.y + rShoulder.y) / 2;
  const anklesVisible = isVisible(lAnkle, 0.35) && isVisible(rAnkle, 0.35);
  const stanceWide = anklesVisible
    ? Math.abs(lAnkle.x - rAnkle.x) >= shoulderWidth * 1.12
    : true;

  const armsOverhead = avgWristY < avgShoulderY - 0.025 && stanceWide;
  const armsDown = avgWristY > avgShoulderY + 0.065;

  const armAngles: number[] = [];
  if (isVisible(lHip)) armAngles.push(angleDegrees(lHip, lShoulder, lWrist));
  if (isVisible(rHip)) armAngles.push(angleDegrees(rHip, rShoulder, rWrist));
  const armLiftDeg = armAngles.length
    ? Math.round(armAngles.reduce((a, b) => a + b, 0) / armAngles.length)
    : armsOverhead
      ? 162
      : 25;

  const phaseProgressPct = mapRangePct(armLiftDeg, 28, 152);
  const symmetryPenalty =
    armAngles.length === 2 ? Math.min(18, Math.abs(armAngles[0] - armAngles[1]) * 0.4) : 0;

  let incrementAmount = 0;
  if (targetMode === 'seconds') {
    const active = armsOverhead || state.phase === 'active_peak';
    if (armsOverhead) state.phase = 'active_peak';
    else if (armsDown) state.phase = 'ready';
    incrementAmount = maybeTimeTick(active);
  } else {
    incrementAmount = applyRepHysteresis(armsOverhead, armsDown);
  }

  const formScore = clampPct(
    (stanceWide ? 90 : 68) + (confidencePct >= 65 ? 10 : 4) - symmetryPenalty
  );
  const coachingHint =
    anklesVisible && !stanceWide && avgWristY < avgShoulderY
      ? 'Jump or step feet wider as your arms reach overhead.'
      : armsOverhead
        ? 'Full overhead reach! Return arms cleanly to your sides.'
        : 'Bring both hands high overhead with wide feet.';

  return {
    detected: true,
    primaryMetricLabel: `Arm lift: ${armLiftDeg}°`,
    primaryAngleDeg: armLiftDeg,
    stage: state.phase,
    incrementAmount,
    limbsTrackedCount,
    formScore,
    confidencePct,
    phaseProgressPct,
    coachingHint,
  };
}
