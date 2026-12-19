import type { CubismMotion3Curve, CubismMotion3Json } from './types';

export interface MotionSegment {
  type: 0 | 1 | 2 | 3; // 0: Linear, 1: Bezier, 2: Stepped, 3: InverseStepped
  t0: number;
  v0: number;
  t1: number;
  v1: number;
  c1t?: number;
  c1v?: number;
  c2t?: number;
  c2v?: number;
}

export interface ParsedMotionCurve {
  target: 'Model' | 'Parameter' | 'PartOpacity';
  id: string;
  segments: MotionSegment[];
  endTime: number;
  endValue: number;
}

export interface ParsedMotion {
  duration: number;
  fps: number;
  loop: boolean;
  curves: ParsedMotionCurve[];
}

/**
 * Parses a Cubism .motion3.json flat Segments array into typed interpolation segments.
 * Format: [t0, v0, segType, ...controlPoints, t1, v1, segType, ...]
 */
export function parseMotionSegments(flat: number[]): MotionSegment[] {
  if (flat.length < 2) return [];
  const segments: MotionSegment[] = [];
  let t0 = flat[0];
  let v0 = flat[1];
  let i = 2;

  while (i < flat.length) {
    const segType = flat[i];
    if (segType === 0 || segType === 2 || segType === 3) {
      if (i + 2 >= flat.length) break;
      const t1 = flat[i + 1];
      const v1 = flat[i + 2];
      segments.push({ type: segType as 0 | 2 | 3, t0, v0, t1, v1 });
      t0 = t1;
      v0 = v1;
      i += 3;
    } else if (segType === 1) {
      if (i + 6 >= flat.length) break;
      const c1t = flat[i + 1];
      const c1v = flat[i + 2];
      const c2t = flat[i + 3];
      const c2v = flat[i + 4];
      const t1 = flat[i + 5];
      const v1 = flat[i + 6];
      segments.push({ type: 1, t0, v0, c1t, c1v, c2t, c2v, t1, v1 });
      t0 = t1;
      v0 = v1;
      i += 7;
    } else {
      break;
    }
  }

  return segments;
}

export function parseMotionJson(motion: CubismMotion3Json): ParsedMotion {
  const curves: ParsedMotionCurve[] = motion.Curves.map((curve: CubismMotion3Curve) => {
    const segments = parseMotionSegments(curve.Segments);
    const last = segments[segments.length - 1];
    return {
      target: curve.Target,
      id: curve.Id,
      segments,
      endTime: last ? last.t1 : curve.Segments[0] ?? 0,
      endValue: last ? last.v1 : curve.Segments[1] ?? 0,
    };
  });

  return {
    duration: motion.Meta.Duration,
    fps: motion.Meta.Fps || 30,
    loop: Boolean(motion.Meta.Loop),
    curves,
  };
}

/**
 * Evaluates a cubic Bezier segment using the standard Cubism restricted Bezier approximation
 * (parametric t linearly mapped across [t0, t1]).
 */
function evalCubicBezier(v0: number, c1v: number, c2v: number, v1: number, t: number): number {
  const u = 1 - t;
  return u * u * u * v0 + 3 * u * u * t * c1v + 3 * u * t * t * c2v + t * t * t * v1;
}

export function evaluateMotionCurve(curve: ParsedMotionCurve, time: number): number {
  const { segments } = curve;
  if (segments.length === 0) return curve.endValue;
  if (time <= segments[0].t0) return segments[0].v0;
  if (time >= curve.endTime) return curve.endValue;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (time >= seg.t0 && time <= seg.t1) {
      const span = seg.t1 - seg.t0;
      const ratio = span > 1e-6 ? Math.max(0, Math.min(1, (time - seg.t0) / span)) : 0;

      if (seg.type === 0) {
        return seg.v0 + (seg.v1 - seg.v0) * ratio;
      }
      if (seg.type === 1) {
        return evalCubicBezier(seg.v0, seg.c1v ?? seg.v0, seg.c2v ?? seg.v1, seg.v1, ratio);
      }
      if (seg.type === 2) {
        return seg.v0;
      }
      if (seg.type === 3) {
        return seg.v1;
      }
    }
  }

  return curve.endValue;
}

export function evaluateMotionAtTime(
  parsed: ParsedMotion,
  elapsedTime: number
): { parameters: Record<string, number>; partOpacities: Record<string, number>; finished: boolean } {
  const duration = Math.max(parsed.duration, 0.001);
  const finished = !parsed.loop && elapsedTime >= duration;
  const sampleTime = parsed.loop ? elapsedTime % duration : Math.min(elapsedTime, duration);

  const parameters: Record<string, number> = {};
  const partOpacities: Record<string, number> = {};

  for (const curve of parsed.curves) {
    const val = evaluateMotionCurve(curve, sampleTime);
    if (curve.target === 'Parameter') {
      parameters[curve.id] = val;
    } else if (curve.target === 'PartOpacity') {
      partOpacities[curve.id] = val;
    }
  }

  return { parameters, partOpacities, finished };
}
