export type WalkPose = Readonly<{ x: number; z: number; yaw: number; pitch: number }>;
export type WalkInput = Readonly<{ forward: number; strafe: number }>;

type Footprint = Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
type WalkWorld = Readonly<{ bounds: Footprint; obstacles: readonly Footprint[] }>;

export const WALK_EYE_HEIGHT = 1.55;
export const WALK_SPEED = 1.55;
export const WALK_MAX_STEP = 0.075;
export const WALK_PITCH_LIMIT = Math.PI * 85 / 180;

const BODY_RADIUS = 0.18;
const CONTACT_EPSILON = 1e-9;

// Blender (x, y, z) exports to Three.js (x, z, -y). The floor is at y = 0.
// Retain the manifest's horizontal clearance from the 3.6 m × 3.4 m shell.
// These footprints enclose the major geometry across the three shipped GLBs.
const roomWorld: WalkWorld = {
  bounds: { minX: 0.20, maxX: 3.40, minZ: -3.20, maxZ: -0.20 },
  obstacles: [
    { minX: -0.01, maxX: 1.04, minZ: -2.05, maxZ: 0 }, // Bed and quilt
    { minX: 1.90, maxX: 3.55, minZ: -3.38, maxZ: -2.69 }, // Desk and desktop props
    { minX: 2.11, maxX: 2.79, minZ: -2.46, maxZ: -1.80 }, // Chair
    { minX: 0.81, maxX: 1.82, minZ: -3.38, maxZ: -2.98 }, // Bookshelf and hanging plant
    { minX: 0.23, maxX: 0.66, minZ: -3.03, maxZ: -2.59 }, // Floor plant
    { minX: 0, maxX: 0.22, minZ: -2.21, maxZ: -0.89 }, // Window sill
    { minX: 2.54, maxX: 3.56, minZ: -0.10, maxZ: 0 }, // Closed door and handle
  ].map(({ minX, maxX, minZ, maxZ }) => ({
    minX: minX - BODY_RADIUS,
    maxX: maxX + BODY_RADIUS,
    minZ: minZ - BODY_RADIUS,
    maxZ: maxZ + BODY_RADIUS,
  })),
};

// The authored hero camera starts in the front-right aisle looking into the room.
export const WALK_SPAWN: WalkPose = Object.freeze({ x: 3.25, z: -0.4, yaw: 0.65, pitch: -0.18 });

type Contact = { time: number; x: number | undefined; z: number | undefined };

/** Sweep the player center through a footprint expanded by the body radius. */
function sweepObstacle(pose: WalkPose, dx: number, dz: number, box: Footprint): Contact | undefined {
  // A player already on a face can move parallel to it freely.
  if (!dx && (pose.x <= box.minX || pose.x >= box.maxX)) return;
  if (!dz && (pose.z <= box.minZ || pose.z >= box.maxZ)) return;

  const faceX = dx > 0 ? box.minX : box.maxX;
  const faceZ = dz > 0 ? box.minZ : box.maxZ;
  const startX = dx ? (faceX - pose.x) / dx : -Infinity;
  const startZ = dz ? (faceZ - pose.z) / dz : -Infinity;
  const endX = dx ? ((dx > 0 ? box.maxX : box.minX) - pose.x) / dx : Infinity;
  const endZ = dz ? ((dz > 0 ? box.maxZ : box.minZ) - pose.z) / dz : Infinity;
  const time = Math.max(startX, startZ);
  if (time < 0 || time > 1 || time >= Math.min(endX, endZ)) return;
  return {
    time,
    x: time - startX <= CONTACT_EPSILON ? faceX : undefined,
    z: time - startZ <= CONTACT_EPSILON ? faceZ : undefined,
  };
}

function firstContact(pose: WalkPose, dx: number, dz: number, world: WalkWorld): Contact {
  const { bounds } = world;
  const wallX = dx > 0 ? bounds.maxX : bounds.minX;
  const wallZ = dz > 0 ? bounds.maxZ : bounds.minZ;
  const timeX = dx ? (wallX - pose.x) / dx : Infinity;
  const timeZ = dz ? (wallZ - pose.z) / dz : Infinity;
  const time = Math.min(1, timeX, timeZ);
  let closest: Contact = {
    time,
    x: time === timeX ? wallX : undefined,
    z: time === timeZ ? wallZ : undefined,
  };
  for (const box of world.obstacles) {
    const hit = sweepObstacle(pose, dx, dz, box);
    if (!hit || hit.time > closest.time + CONTACT_EPSILON) continue;
    if (hit.time < closest.time - CONTACT_EPSILON) {
      closest = hit;
    } else {
      closest.time = Math.min(closest.time, hit.time);
      closest.x ??= hit.x;
      closest.z ??= hit.z;
    }
  }
  return closest;
}

/** Cap elapsed seconds after a delayed frame and ignore invalid or reversed clocks. */
export function walkFrameTime(seconds: number): number {
  return Number.isFinite(seconds) ? Math.max(0, Math.min(seconds, WALK_MAX_STEP)) : 0;
}

/** Apply turn deltas in radians. Positive yaw looks left and positive pitch looks up. */
export function turnWalk(pose: WalkPose, yaw: number, pitch: number): WalkPose {
  const turn = Number.isFinite(yaw) ? yaw % (2 * Math.PI) : 0;
  const tilt = Number.isFinite(pitch) ? pitch : 0;
  const heading = pose.yaw + turn;
  return {
    ...pose,
    yaw: Math.atan2(Math.sin(heading), Math.cos(heading)),
    pitch: Math.max(-WALK_PITCH_LIMIT, Math.min(WALK_PITCH_LIMIT, pose.pitch + tilt)),
  };
}

/** Advance a valid player pose using yaw and normalized input on the horizontal floor. */
export function stepWalk(pose: WalkPose, input: WalkInput, seconds: number, world = roomWorld): WalkPose {
  const duration = walkFrameTime(seconds);
  const { forward, strafe } = input;
  const magnitude = Math.hypot(forward, strafe);
  if (!duration || !magnitude || !Number.isFinite(magnitude)) return pose;

  const divisor = Math.max(1, magnitude);
  const forwardInput = forward / divisor;
  const strafeInput = strafe / divisor;
  const distance = WALK_SPEED * duration;
  const sin = Math.sin(pose.yaw);
  const cos = Math.cos(pose.yaw);
  let dx = (strafeInput * cos - forwardInput * sin) * distance;
  let dz = (-strafeInput * sin - forwardInput * cos) * distance;
  let next = pose;

  // Each impact removes one axis of travel. A second sweep either slides the
  // rest of the way or stops at the next face. Snap to faces to preserve tangency.
  for (let contact = 0; contact < 2 && (dx || dz); contact += 1) {
    const hit = firstContact(next, dx, dz, world);
    next = { ...next, x: hit.x ?? next.x + dx * hit.time, z: hit.z ?? next.z + dz * hit.time };
    dx = hit.x === undefined ? dx * (1 - hit.time) : 0;
    dz = hit.z === undefined ? dz * (1 - hit.time) : 0;
  }
  return next;
}
