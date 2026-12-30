import { describe, expect, it } from 'vitest';
import { heroPose, JUMP_SECONDS } from '../src/ui/HeroMotion';

describe('Player animation', () => {
  it('plants alternating feet at the same distance at different framerates', () => {
    expect(heroPose(0, true, { distance: 28 }).step).toBe(1);
    expect(heroPose(10, true, { distance: 84 }).step).toBe(-1);
    expect(heroPose(10, false, { distance: 84 }).step).toBe(0);
  });

  it('returns to rest after jumping and suppresses nonessential motion when requested', () => {
    const pose = { jump: JUMP_SECONDS / 2, greeting: 0.5, distance: 28 };
    expect(heroPose(1, true, pose).lift).toBe(34);
    expect(heroPose(1, false, { jump: 2 })).toEqual(heroPose(1, false));
    expect(heroPose(5, true, pose, true)).toMatchObject({ lift: 0, wave: 0, step: 0, flap: 0 });
  });
});
