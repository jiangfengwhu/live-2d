import type { CubismPhysics3Json, CubismPhysicsSetting } from './types';

interface Vec2 {
  x: number;
  y: number;
}

interface ParticleState {
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  vx: number;
  vy: number;
  lastGravityX: number;
  lastGravityY: number;
  mobility: number;
  delay: number;
  acceleration: number;
  radius: number;
}

interface RigState {
  setting: CubismPhysicsSetting;
  particles: ParticleState[];
  prevOutputs: number[];
  currentOutputs: number[];
}

export interface PhysicsParameterStore {
  get(id: string): number | undefined;
  getRange(id: string): { min: number; max: number; def: number } | undefined;
  set(id: string, value: number): void;
}

const AIR_RESISTANCE = 5.0;
const MOVEMENT_THRESHOLD = 0.001;
const MAX_DELTA_TIME = 0.05;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function radianToDirection(radian: number): Vec2 {
  return {
    x: Math.sin(radian),
    y: Math.cos(radian),
  };
}

function directionToRadian(from: Vec2, to: Vec2): number {
  const q1 = Math.atan2(to.y, to.x);
  const q2 = Math.atan2(from.y, from.x);
  let ret = q1 - q2;
  while (ret < -Math.PI) ret += Math.PI * 2;
  while (ret > Math.PI) ret -= Math.PI * 2;
  return ret;
}

export function normalizePhysicsValue(
  value: number,
  min: number,
  max: number,
  def: number,
  normMin: number,
  normMax: number,
  normDef: number,
  isInverted: boolean
): number {
  const clamped = clamp(value, min, max);
  const maxSpan = Math.max(Math.abs(max - def), 1e-5);
  const minSpan = Math.max(Math.abs(def - min), 1e-5);
  const normalized =
    clamped >= def
      ? normDef + ((clamped - def) / maxSpan) * (normMax - normDef)
      : normDef - ((def - clamped) / minSpan) * (normDef - normMin);
  return isInverted ? -normalized : normalized;
}

/**
 * Pure TypeScript implementation of the official Live2D Cubism physics pendulum solver
 * (fixed-timestep 30Hz/authored-FPS integration with smooth frame interpolation).
 */
export class CubismPhysicsSolver {
  private rigs: RigState[] = [];
  private gravity: Vec2 = { x: 0, y: -1 };
  private wind: Vec2 = { x: 0, y: 0 };
  private physicsDeltaTime = 1 / 30;
  private remainTime = 0;

  constructor(physicsJson: CubismPhysics3Json) {
    this.gravity = {
      x: physicsJson.Meta?.EffectiveForces?.Gravity?.X ?? 0,
      y: physicsJson.Meta?.EffectiveForces?.Gravity?.Y ?? -1,
    };
    this.wind = {
      x: physicsJson.Meta?.EffectiveForces?.Wind?.X ?? 0,
      y: physicsJson.Meta?.EffectiveForces?.Wind?.Y ?? 0,
    };

    const fps = physicsJson.Meta?.Fps && physicsJson.Meta.Fps > 0 ? physicsJson.Meta.Fps : 30;
    this.physicsDeltaTime = 1 / fps;

    this.rigs = (physicsJson.PhysicsSettings || []).map((setting) => {
      const particles: ParticleState[] = setting.Vertices.map((v) => ({
        x: v.Position.X,
        y: v.Position.Y,
        lastX: v.Position.X,
        lastY: v.Position.Y,
        vx: 0,
        vy: 0,
        lastGravityX: 0,
        lastGravityY: 1,
        mobility: v.Mobility,
        delay: Math.max(v.Delay, 0.01),
        acceleration: v.Acceleration,
        radius: v.Radius,
      }));
      return {
        setting,
        particles,
        prevOutputs: new Array(setting.Output.length).fill(0),
        currentOutputs: new Array(setting.Output.length).fill(0),
      };
    });
  }

  public reset(): void {
    this.remainTime = 0;
    for (const rig of this.rigs) {
      rig.setting.Vertices.forEach((v, idx) => {
        const p = rig.particles[idx];
        p.x = v.Position.X;
        p.y = v.Position.Y;
        p.lastX = v.Position.X;
        p.lastY = v.Position.Y;
        p.vx = 0;
        p.vy = 0;
        p.lastGravityX = 0;
        p.lastGravityY = 1;
      });
      rig.prevOutputs.fill(0);
      rig.currentOutputs.fill(0);
    }
  }

  public evaluate(dtSeconds: number, store: PhysicsParameterStore): void {
    const dt = clamp(dtSeconds, 0, MAX_DELTA_TIME);
    if (dt <= 0) return;

    this.remainTime += dt;
    let steps = 0;
    const maxSteps = 4;

    while (this.remainTime >= this.physicsDeltaTime && steps < maxSteps) {
      this.stepFixed(this.physicsDeltaTime, store);
      this.remainTime -= this.physicsDeltaTime;
      steps++;
    }

    // Prevent runaway accumulator on long stalls
    if (this.remainTime > this.physicsDeltaTime) {
      this.remainTime = this.physicsDeltaTime;
    }

    const alpha = clamp(this.remainTime / this.physicsDeltaTime, 0, 1);
    this.applyInterpolatedOutputs(alpha, store);
  }

  private stepFixed(stepDt: number, store: PhysicsParameterStore): void {
    for (const rig of this.rigs) {
      const { setting, particles } = rig;
      if (particles.length < 2) continue;

      // Save previous outputs for smooth inter-frame interpolation
      for (let o = 0; o < rig.currentOutputs.length; o++) {
        rig.prevOutputs[o] = rig.currentOutputs[o];
      }

      // 1. Aggregate normalized inputs
      let totalAngle = 0;
      let totalTranslationX = 0;
      let totalTranslationY = 0;

      for (const input of setting.Input) {
        const val = store.get(input.Source.Id);
        const range = store.getRange(input.Source.Id);
        if (val === undefined || !range) continue;

        const weight = input.Weight / 100;
        if (input.Type === 'Angle') {
          const norm = normalizePhysicsValue(
            val,
            range.min,
            range.max,
            range.def,
            setting.Normalization.Angle.Minimum,
            setting.Normalization.Angle.Maximum,
            setting.Normalization.Angle.Default,
            input.Reflect
          );
          totalAngle += norm * weight;
        } else {
          const norm = normalizePhysicsValue(
            val,
            range.min,
            range.max,
            range.def,
            setting.Normalization.Position.Minimum,
            setting.Normalization.Position.Maximum,
            setting.Normalization.Position.Default,
            input.Reflect
          );
          if (input.Type === 'X') {
            totalTranslationX += norm * weight;
          } else {
            totalTranslationY += norm * weight;
          }
        }
      }

      // 2. Official Cubism updateParticles algorithm
      particles[0].x = totalTranslationX;
      particles[0].y = totalTranslationY;

      const totalRadian = (totalAngle * Math.PI) / 180;
      const currentGravity = radianToDirection(totalRadian);
      const gravLen = Math.hypot(currentGravity.x, currentGravity.y) || 1;
      currentGravity.x /= gravLen;
      currentGravity.y /= gravLen;

      const thresholdValue =
        MOVEMENT_THRESHOLD * Math.abs(setting.Normalization.Position.Maximum || 10);

      for (let i = 1; i < particles.length; i++) {
        const prev = particles[i - 1];
        const curr = particles[i];

        const forceX = currentGravity.x * curr.acceleration + this.wind.x;
        const forceY = currentGravity.y * curr.acceleration + this.wind.y;

        curr.lastX = curr.x;
        curr.lastY = curr.y;

        const delay = curr.delay * stepDt * 30.0;

        let dirX = curr.x - prev.x;
        let dirY = curr.y - prev.y;

        const radian =
          directionToRadian(
            { x: curr.lastGravityX, y: curr.lastGravityY },
            currentGravity
          ) / AIR_RESISTANCE;

        const cosR = Math.cos(radian);
        const sinR = Math.sin(radian);
        const rotX = cosR * dirX - dirY * sinR;
        const rotY = sinR * dirX + dirY * cosR;
        dirX = rotX;
        dirY = rotY;

        let nextX = prev.x + dirX + curr.vx * delay + forceX * delay * delay;
        let nextY = prev.y + dirY + curr.vy * delay + forceY * delay * delay;

        const ndx = nextX - prev.x;
        const ndy = nextY - prev.y;
        const nLen = Math.hypot(ndx, ndy);
        const targetRadius = Math.max(curr.radius, 0.001);
        if (nLen > 1e-6) {
          nextX = prev.x + (ndx / nLen) * targetRadius;
          nextY = prev.y + (ndy / nLen) * targetRadius;
        } else {
          nextX = prev.x;
          nextY = prev.y + targetRadius;
        }

        if (Math.abs(nextX) < thresholdValue) {
          nextX = 0;
        }

        if (delay > 1e-6) {
          curr.vx = ((nextX - curr.lastX) / delay) * curr.mobility;
          curr.vy = ((nextY - curr.lastY) / delay) * curr.mobility;
        } else {
          curr.vx = 0;
          curr.vy = 0;
        }

        curr.x = nextX;
        curr.y = nextY;
        curr.lastGravityX = currentGravity.x;
        curr.lastGravityY = currentGravity.y;
      }

      // 3. Official Cubism output angle / translation evaluation
      for (let o = 0; o < setting.Output.length; o++) {
        const output = setting.Output[o];
        const vIdx = output.VertexIndex;
        if (vIdx < 1 || vIdx >= particles.length) continue;

        const curr = particles[vIdx];
        const prev = particles[vIdx - 1];
        const trans: Vec2 = { x: curr.x - prev.x, y: curr.y - prev.y };

        let rawOut = 0;
        if (output.Type === 'Angle') {
          let parentDir: Vec2;
          if (vIdx >= 2) {
            parentDir = {
              x: particles[vIdx - 1].x - particles[vIdx - 2].x,
              y: particles[vIdx - 1].y - particles[vIdx - 2].y,
            };
          } else {
            parentDir = { x: -this.gravity.x, y: -this.gravity.y };
          }
          rawOut = directionToRadian(parentDir, trans);
        } else if (output.Type === 'X') {
          rawOut = trans.x;
        } else {
          rawOut = trans.y;
        }

        if (output.Reflect) {
          rawOut = -rawOut;
        }

        rig.currentOutputs[o] = rawOut;
      }
    }
  }

  private applyInterpolatedOutputs(alpha: number, store: PhysicsParameterStore): void {
    for (const rig of this.rigs) {
      const { setting } = rig;
      for (let o = 0; o < setting.Output.length; o++) {
        const output = setting.Output[o];
        const range = store.getRange(output.Destination.Id);
        if (!range) continue;

        const interpRaw = rig.prevOutputs[o] * (1 - alpha) + rig.currentOutputs[o] * alpha;
        const scaled = clamp(interpRaw * output.Scale, range.min, range.max);
        const weight = clamp(output.Weight / 100, 0, 1);

        if (weight >= 1.0) {
          store.set(output.Destination.Id, scaled);
        } else {
          const existing = store.get(output.Destination.Id) ?? range.def;
          const blended = existing * (1 - weight) + scaled * weight;
          store.set(output.Destination.Id, clamp(blended, range.min, range.max));
        }
      }
    }
  }
}
