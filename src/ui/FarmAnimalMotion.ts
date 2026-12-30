import type { FarmAnimalZoneId } from '../types/game';

export const zoneCenters = {
  chicken: { x: 6.65, z: -1.22 },
  cow: { x: -6.65, z: -1.22 },
  fish: { x: 6.7, z: 3.52 },
  sheep: { x: -5.66, z: 3.62 }
};

export type AnimalKind = keyof typeof zoneCenters;
export type AnimalCounts = Record<FarmAnimalZoneId, number>;

export interface AnimalPose {
  kind: AnimalKind;
  x: number;
  z: number;
  size: number;
  frame: number;
  flip: boolean;
  rotation: number;
  feeding: boolean;
}

export const FOOT_LINE = 0.87;
const FEED_SECONDS = 3.6;

// Frames 0–3 are a stride, 4–7 are head up, head down and two grazing poses.
function landPose(kind: Exclude<AnimalKind, 'fish'>, index: number, count: number,
  t: number, eating: number, azimuth: number): AnimalPose {
  const hen = kind === 'chicken';
  const sheep = kind === 'sheep';
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const row = Math.floor(index / columns);
  const inRow = Math.min(columns, count - row * columns);
  const pitch = 3.34 / columns;
  const size = Math.min(hen ? 0.98 : sheep ? 1.16 : 1.76, pitch * 0.85);
  const range = Math.min(sheep ? 0.37 : 0.94, (pitch - size * 0.94) / 2);
  const center = zoneCenters[kind];
  const cx = center.x + (index % columns - (inRow - 1) / 2) * pitch;
  const cz = center.z + (row - (rows - 1) / 2) * Math.min(1.09, 2.95 / rows) + (sheep ? 0 : 0.25);

  // Stop at each end to graze. Feet stay planted through the whole feeding cycle.
  const walk = (hen ? 2.05 : sheep ? 1.65 : 2.9) * (1 + (index % 4) * 0.065);
  const rest = hen ? 2.15 : 3.25;
  const half = walk + rest;
  const phase = (t + index * 2.83 + (sheep ? 2.8 : 0.25)) % (2 * half);
  const backwards = phase >= half;
  const local = phase % half;
  const travel = Math.min(local / walk, 1);
  const offset = (2 * travel - 1) * (backwards ? -1 : 1);
  const feeding = eating > 0;
  let frame: number;
  if (feeding || local >= walk) {
    const elapsed = feeding ? eating : local - walk;
    const cycle = hen ? 0.51 : 1.58;
    const p = (elapsed / cycle + index * 0.19) % 1;
    if (hen) frame = p < 0.18 ? 4 : p < 0.32 || p > 0.84 ? 5 : p < 0.55 ? 6 : 7;
    else frame = p < 0.12 ? 4 : p < 0.3 || p > 0.89 ? 5 : p < 0.7 ? 6 : 7;
  } else {
    const strides = hen ? 4 : sheep ? 1 : 2;
    frame = Math.floor(travel * strides * 4) % 4;
  }
  return {
    kind, frame, size, feeding,
    x: cx + range * offset,
    z: cz + Math.sin(offset * 2.4 + index) * 0.08,
    rotation: 0, flip: backwards !== (Math.cos(azimuth) < 0)
  };
}

function fishPose(index: number, count: number, t: number, feeding: boolean,
  azimuth: number, polar: number): AnimalPose {
  const ring = index % 3;
  const angle = t * (0.72 + ring * 0.15) + index * 2.4 + 4.1;
  const rx = 0.79 + ring * 0.16;
  const rz = rx * 0.78;
  const dx = -Math.sin(angle) * rx;
  const dz = Math.cos(angle) * rz;
  // Project the tangent, so the koi's nose still leads the turn after an orbit.
  const vx = dx * Math.cos(azimuth) - dz * Math.sin(azimuth);
  const vy = (dx * Math.sin(azimuth) + dz * Math.cos(azimuth)) * Math.cos(polar);
  return {
    kind: 'fish', feeding,
    x: zoneCenters.fish.x + 0.25 + Math.cos(angle) * rx,
    z: zoneCenters.fish.z - 0.12 + Math.sin(angle) * rz,
    size: Math.min(1, 2.35 / Math.sqrt(count)), frame: Math.floor(t * 10 + index * 3) % 8,
    rotation: Math.atan2(vx, -vy), flip: false
  };
}

export class FarmAnimalMotion {
  private readonly time = { cow: 0, chicken: 0, fish: 0, sheep: 0 };
  private readonly feedRemaining = { cow: 0, chicken: 0, fish: 0, sheep: 0 };
  readonly poses: AnimalPose[] = [];

  feed(zone: FarmAnimalZoneId) {
    this.feedRemaining[zone] = FEED_SECONDS;
  }

  feedProgress(kind: AnimalKind): number {
    return 1 - this.feedRemaining[kind] / FEED_SECONDS;
  }

  update(dt: number, counts: AnimalCounts, azimuth: number, polar: number, reducedMotion: boolean) {
    this.poses.length = 0;
    for (const kind of ['chicken', 'cow', 'fish', 'sheep'] as const) {
      const remaining = reducedMotion ? 0 : Math.max(0, this.feedRemaining[kind] - dt);
      this.feedRemaining[kind] = remaining;
      const eating = remaining > 0 ? FEED_SECONDS - remaining : 0;
      if (!reducedMotion) this.time[kind] += dt * (remaining === 0 ? 1 : kind === 'fish' ? 1.85 : 0);
      const t = this.time[kind];
      // Retain the single preview in a locked pen and the decorative sheep.
      const count = kind === 'sheep' ? 1 : Math.max(1, counts[kind]);
      for (let i = 0; i < count; i++) {
        this.poses.push(kind === 'fish'
          ? fishPose(i, count, t, remaining > 0, azimuth, polar)
          : landPose(kind, i, count, t, eating, azimuth));
      }
    }
  }
}
