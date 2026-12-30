/** Distance controls the gait. Other actions use elapsed seconds from their start. */
export interface HeroMotion {
  distance?: number;
  jump?: number;
  greeting?: number;
  portal?: number;
  offset?: number;
}

export const JUMP_SECONDS = 0.72;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const tau = Math.PI * 2;

export function heroPose(time: number, moving: boolean, motion: HeroMotion = {}, reduced = false) {
  const t = reduced ? 0 : time + (motion.offset ?? 0);
  const stride = !reduced && moving
    ? (motion.distance === undefined ? t / 0.48 : motion.distance / 112) * tau : 0;
  const step = Math.sin(stride);
  const jumpTime = reduced ? 0 : clamp((motion.jump ?? 0) / JUMP_SECONDS);
  const flight = clamp((jumpTime - 0.1) / 0.8);
  const height = flight * (1 - flight) * 4;
  const squat = jumpTime >= 1 ? 0 : Math.sin(Math.PI * clamp(jumpTime / 0.1))
    + Math.sin(Math.PI * clamp((jumpTime - 0.9) / 0.1));
  const greeting = reduced ? 0 : clamp((motion.greeting ?? 0) / 1.45);
  const wave = Math.min(1, greeting * 6, (1 - greeting) * 6);
  const portal = reduced ? 0 : clamp(motion.portal ?? 0);
  const breath = Math.sin(t * 3);
  return {
    step, height, squat, portal, wave,
    lift: height * 34 + portal * portal * 31,
    bob: 2.2 * squat - 1.7 * step * step + breath * 0.48,
    tilt: step * 0.055 - 0.09 * wave - 0.08 * height,
    waveAngle: wave * (1.04 + 0.44 * Math.sin(greeting * tau * 3)),
    swing: -step * 0.35 + 0.045 * breath,
    flap: Math.sin(t * (moving ? 6 : 3.5)) * (moving ? 0.22 : 0.13) - 0.35 * height - 0.42 * portal,
    head: breath * 0.65 - wave * 0.45 + 0.4 * step,
    blink: !reduced && (t % 3.85 > 3.72 || (t % 7.7 > 4.05 && t % 7.7 < 4.15))
  };
}
export type HeroPose = ReturnType<typeof heroPose>;
