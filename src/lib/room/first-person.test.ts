import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { FirstPersonController, type FirstPersonState } from './first-person';
import { WALK_EYE_HEIGHT, WALK_PITCH_LIMIT, WALK_SPAWN } from './walk-physics';

function setup(requestPointerLock: () => Promise<void> | undefined = () => undefined) {
  const document = Object.assign(new EventTarget(), {
    defaultView: new EventTarget(),
    pointerLockElement: null as object | null,
    exitPointerLock: vi.fn(() => { document.pointerLockElement = null; }),
  });
  const element = { ownerDocument: document, requestPointerLock };
  const camera = new PerspectiveCamera();
  const states: FirstPersonState[] = [];
  const controller = new FirstPersonController(element as unknown as HTMLElement, camera, {
    onStateChange: (state) => states.push(state),
  });
  return {
    controller, camera, states, document,
    changeLock(locked: boolean) {
      document.pointerLockElement = locked ? element : null;
      document.dispatchEvent(new Event('pointerlockchange'));
    },
    key(type: 'keydown' | 'keyup', code: string) {
      const event = Object.assign(new Event(type, { cancelable: true }), { code });
      document.dispatchEvent(event);
      return event;
    },
    look(movementX: number, movementY: number) {
      document.dispatchEvent(Object.assign(new Event('mousemove'), { movementX, movementY }));
    },
  };
}

describe('first-person camera', () => {
  it('clears held input on unlock and resumes from the previous pose', () => {
    const { camera, controller, states, changeLock, key } = setup();
    expect(controller.start()).toBe(true);
    expect(controller.pose).toBeNull();
    changeLock(true);
    expect(controller.pose).toEqual(WALK_SPAWN);
    expect(camera.position.toArray()).toEqual([WALK_SPAWN.x, WALK_EYE_HEIGHT, WALK_SPAWN.z]);
    expect(key('keydown', 'KeyW').defaultPrevented).toBe(true);
    controller.update(0.05);
    const walked = controller.pose;
    expect(camera.position.z).toBeLessThan(WALK_SPAWN.z);
    expect(camera.position.y).toBe(WALK_EYE_HEIGHT);

    changeLock(false);
    expect(controller.pose).toBeNull();
    expect(key('keydown', 'KeyW').defaultPrevented).toBe(false);
    controller.start();
    changeLock(true);
    controller.update(0.05);
    expect(controller.pose).toEqual(walked);
    expect(states).toEqual(['requesting', 'active', 'idle', 'requesting', 'active']);
    controller.stop();
    controller.resetView();
    controller.start();
    changeLock(true);
    expect(controller.pose).toEqual(WALK_SPAWN);
    controller.dispose();
  });

  it('updates the camera aim from mouse and keyboard while leaving interaction keys available', () => {
    const { camera, controller, changeLock, key, look } = setup();
    controller.start();
    changeLock(true);
    controller.configure(1.5);
    look(100, -2000);
    const aimed = camera.getWorldDirection(new Vector3());
    expect(aimed.y).toBeCloseTo(Math.sin(WALK_PITCH_LIMIT));
    expect(controller.pose?.yaw).toBeCloseTo(WALK_SPAWN.yaw - 0.30);
    expect(key('keydown', 'KeyE').defaultPrevented).toBe(false);
    key('keydown', 'ArrowDown');
    controller.update(0.05);
    expect(controller.pose?.pitch).toBeLessThan(WALK_PITCH_LIMIT);
    key('keyup', 'ArrowDown');
    const pose = controller.pose;
    controller.update(0.05);
    expect(controller.pose).toEqual(pose);
    controller.dispose();
  });

  it('releases lock on blur and ignores movement after stopping', () => {
    const { controller, camera, document, changeLock, key, look } = setup();
    controller.start();
    changeLock(true);
    key('keydown', 'KeyW');
    document.defaultView.dispatchEvent(new Event('blur'));
    expect(controller.state).toBe('idle');
    expect(controller.pose).toBeNull();
    expect(document.exitPointerLock).toHaveBeenCalledOnce();
    look(300, 300);
    controller.update(0.05);
    expect(camera.position.toArray()).toEqual([WALK_SPAWN.x, WALK_EYE_HEIGHT, WALK_SPAWN.z]);
    expect(camera.rotation.y).toBe(WALK_SPAWN.yaw);
    controller.dispose();
  });

  it('releases a late grant after cancellation or disposal', () => {
    const { controller, document, changeLock } = setup();
    controller.start();
    controller.stop();
    changeLock(true);
    expect(document.exitPointerLock).toHaveBeenCalledTimes(1);
    expect(controller.pose).toBeNull();

    controller.start();
    controller.dispose();
    changeLock(true);
    expect(document.exitPointerLock).toHaveBeenCalledTimes(2);
    expect(controller.start()).toBe(false);
    expect(controller.pose).toBeNull();
  });

  it('reports denied pointer lock across legacy and promise-returning browsers', async () => {
    const legacy = setup();
    legacy.controller.start();
    legacy.document.dispatchEvent(new Event('pointerlockerror'));
    expect(legacy.controller.state).toBe('unavailable');
    expect(legacy.controller.pose).toBeNull();
    legacy.controller.dispose();

    const modern = setup(() => Promise.reject(new Error('Pointer lock denied')));
    modern.controller.start();
    await Promise.resolve();
    expect(modern.controller.state).toBe('unavailable');
    expect(modern.controller.pose).toBeNull();
    modern.controller.dispose();
  });

  it('walks by touch without a pointer lock', () => {
    const { camera, controller, states, look } = setup();
    expect(controller.start('touch')).toBe(true);
    expect(controller.touch).toBe(true);
    controller.move(1, 0);
    controller.update(0.05);
    expect(camera.position.z).toBeLessThan(WALK_SPAWN.z);
    controller.look(-50, 0);
    expect(controller.pose!.yaw).toBeLessThan(WALK_SPAWN.yaw);
    const turned = controller.pose;
    look(400, 0);
    expect(controller.pose).toEqual(turned);
    controller.stop();
    expect(controller.active).toBe(false);
    expect(states).toEqual(['active', 'idle']);
  });
});
