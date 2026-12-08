import { describe, expect, it } from 'vitest';
import { AdaptiveResolution } from './adaptive';

describe('adaptive resolution context', () => {
  it('ignores hidden, modal and idle windows', () => {
    const controller = new AdaptiveResolution();
    for (let i = 0; i < 10; i += 1) controller.sample(50, 60, { active: false });
    expect(controller.scale).toBe(1);
    for (let i = 0; i < 10; i += 1) controller.sample(50, 60, { idle: true });
    expect(controller.scale).toBe(1);
  });

  it('does not count fast modal frames as recovery evidence', () => {
    const controller = new AdaptiveResolution();
    for (let i = 0; i < 3; i += 1) controller.sample(25, 60);
    expect(controller.scale).toBeCloseTo(0.85);
    for (let i = 0; i < 20; i += 1) controller.sample(10, 60, { active: false });
    expect(controller.scale).toBeCloseTo(0.85);
  });

  it('drops immediately on an interaction spike and holds through interaction', () => {
    const controller = new AdaptiveResolution();
    expect(controller.sample(40, 60, { interacting: true })).toBe('down');
    expect(controller.scale).toBeCloseTo(0.85);
    for (let i = 0; i < 20; i += 1) controller.sample(10, 60, { interacting: true });
    expect(controller.scale).toBeCloseTo(0.85);
  });

  it('uses two slow windows while interacting and three when settled', () => {
    const interacting = new AdaptiveResolution();
    interacting.sample(22, 60, { interacting: true });
    expect(interacting.scale).toBe(1);
    interacting.sample(22, 60, { interacting: true });
    expect(interacting.scale).toBeCloseTo(0.85);

    const settled = new AdaptiveResolution();
    settled.sample(22, 60, { interacting: false });
    settled.sample(22, 60, { interacting: false });
    expect(settled.scale).toBe(1);
    settled.sample(22, 60, { interacting: false });
    expect(settled.scale).toBeCloseTo(0.85);
  });

  it('recovers after the visitor stops interacting', () => {
    const controller = new AdaptiveResolution();
    for (let i = 0; i < 3; i += 1) controller.sample(25, 60);
    expect(controller.scale).toBeCloseTo(0.85);
    for (let i = 0; i < 13; i += 1) controller.sample(10, 60, { interacting: false });
    expect(controller.scale).toBeCloseTo(0.95);
  });

  it('honours a lowered preset ceiling immediately and never rises above it', () => {
    const controller = new AdaptiveResolution();
    expect(controller.sample(16, 60, { ceiling: 0.8 })).toBe('down');
    expect(controller.scale).toBeCloseTo(0.8);
    expect(controller.ceiling).toBeCloseTo(0.8);
    for (let i = 0; i < 20; i += 1) controller.sample(10, 60);
    expect(controller.scale).toBeCloseTo(0.8);
  });

  it('pauses and resets accumulated evidence', () => {
    const controller = new AdaptiveResolution();
    controller.sample(25, 60);
    controller.sample(25, 60);
    controller.pause();
    controller.sample(25, 60);
    expect(controller.scale).toBe(1);
    controller.reset();
    expect(controller.scale).toBe(1);
  });

  it('can be configured for a different floor and step', () => {
    const controller = new AdaptiveResolution({ floor: 0.75, downStep: 0.1 });
    for (let i = 0; i < 3; i += 1) controller.sample(40, 60);
    expect(controller.scale).toBeCloseTo(0.9);
    for (let i = 0; i < 20; i += 1) controller.sample(40, 60);
    expect(controller.scale).toBe(0.75);
  });
});
