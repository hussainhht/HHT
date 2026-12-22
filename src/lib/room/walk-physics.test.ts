import { describe, expect, it } from 'vitest';
import { stepWalk, turnWalk, WALK_MAX_STEP, WALK_PITCH_LIMIT, WALK_SPAWN, WALK_SPEED, type WalkPose } from './walk-physics';

const origin: WalkPose = { x: 0, z: 0, yaw: 0, pitch: 0 };
const forward = { forward: 1, strafe: 0 };
const diagonal = { forward: 1, strafe: 1 };
const openFloor = { bounds: { minX: -3, maxX: 3, minZ: -3, maxZ: 3 }, obstacles: [] };

function walkForward(pose: WalkPose): WalkPose {
  for (let frame = 0; frame < 240; frame += 1) pose = stepWalk(pose, forward, 1 / 60);
  return pose;
}

describe('Crimson Room walking physics', () => {
  it('walks in the yaw direction on the floor at equal cardinal and diagonal speeds', () => {
    const facingLeft = { ...origin, yaw: Math.PI / 2, pitch: WALK_PITCH_LIMIT };
    const straight = stepWalk(facingLeft, forward, 0.05, openFloor);
    const corner = stepWalk(facingLeft, diagonal, 0.05, openFloor);
    expect(straight.x).toBeCloseTo(-WALK_SPEED * 0.05);
    expect(straight.z).toBeCloseTo(0);
    expect(Math.hypot(corner.x, corner.z)).toBeCloseTo(Math.hypot(straight.x, straight.z));
    expect(straight.pitch).toBe(WALK_PITCH_LIMIT);
  });

  it('caps stalled frames and ignores invalid or reversed timing', () => {
    const afterStall = stepWalk(origin, forward, 20, openFloor);
    expect(afterStall.z).toBeCloseTo(-WALK_SPEED * WALK_MAX_STEP);
    expect(stepWalk(origin, forward, -1, openFloor)).toBe(origin);
    expect(stepWalk(origin, forward, NaN, openFloor)).toBe(origin);
    expect(stepWalk(origin, forward, Infinity, openFloor)).toBe(origin);
  });

  it('hits a thin collider even if a full frame would cross it', () => {
    const world = { ...openFloor, obstacles: [{ minX: -0.1, maxX: 0.1, minZ: -0.061, maxZ: -0.06 }] };
    const hit = stepWalk(origin, forward, WALK_MAX_STEP, world);
    expect(hit.z).toBeCloseTo(-0.06);
    expect(stepWalk(hit, forward, WALK_MAX_STEP, world)).toEqual(hit);
  });

  it('slides along a face and handles a second impact during the same frame', () => {
    const face = { minX: 0.04, maxX: 0.10, minZ: -0.5, maxZ: 0.5 };
    const wall = { minX: -1, maxX: 1, minZ: -0.07, maxZ: -0.06 };
    const slide = stepWalk(origin, diagonal, WALK_MAX_STEP, { ...openFloor, obstacles: [face] });
    expect(slide.x).toBeCloseTo(0.04);
    expect(slide.z).toBeCloseTo(-WALK_SPEED * WALK_MAX_STEP / Math.SQRT2);
    const stopped = stepWalk(origin, diagonal, WALK_MAX_STEP, { ...openFloor, obstacles: [face, wall] });
    expect(stopped.x).toBeCloseTo(0.04);
    expect(stopped.z).toBeCloseTo(-0.06);
  });

  it('allows tangent travel along an exact corner and blocks travel into it', () => {
    const world = { ...openFloor, obstacles: [{ minX: 0.04, maxX: 0.10, minZ: -0.10, maxZ: -0.04 }] };
    const corner = stepWalk(origin, diagonal, WALK_MAX_STEP, world);
    expect(corner.x).toBe(0.04);
    expect(corner.z).toBe(-0.04);
    expect(stepWalk(corner, diagonal, WALK_MAX_STEP, world)).toEqual(corner);
    expect(stepWalk(corner, forward, WALK_MAX_STEP, world).z).toBeLessThan(-0.10);
  });

  it.each([
    ['desk', { x: 1.4, z: -2, yaw: 0 }, 'z', -2.68],
    ['side table straight ahead of the spawn', { x: WALK_SPAWN.x, z: WALK_SPAWN.z, yaw: 0 }, 'z', -2.57],
    ['chair', { x: 0.6, z: -1, yaw: 0 }, 'z', -1.78],
    ['side table', { x: 2.25, z: -2, yaw: 0 }, 'z', -2.57],
    ['curtain', { x: 2.7, z: -2, yaw: -Math.PI / 2 }, 'x', 2.96],
    ['wardrobe', { x: 1.5, z: -1.4, yaw: Math.PI / 2 }, 'x', 0.23],
    ['near wall', { x: WALK_SPAWN.x, z: WALK_SPAWN.z, yaw: Math.PI }, 'z', -0.22],
  ] as const)('stops the player at the %s', (_, start, axis, boundary) => {
    expect(walkForward({ ...WALK_SPAWN, ...start })[axis]).toBeCloseTo(boundary);
  });

  it('bounds pitch and keeps yaw continuous through full turns', () => {
    const aimedUp = turnWalk(origin, 5 * Math.PI / 2, 10);
    expect(aimedUp.pitch).toBe(WALK_PITCH_LIMIT);
    expect(aimedUp.yaw).toBeCloseTo(Math.PI / 2);
    const aimedDown = turnWalk(aimedUp, -Math.PI / 2, -10);
    expect(aimedDown.pitch).toBe(-WALK_PITCH_LIMIT);
    expect(aimedDown.yaw).toBeCloseTo(0);
  });
});
