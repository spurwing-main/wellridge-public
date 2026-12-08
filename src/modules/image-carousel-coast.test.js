import { afterEach, describe, expect, it, vi } from "vitest";
import { releaseScroll } from "./image-carousel-coast.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function flick(velocity, cruise = true) {
  let position = 0;
  let next;
  let now = 100;
  const done = vi.fn();
  vi.spyOn(performance, "now").mockReturnValue(now);
  vi.stubGlobal("requestAnimationFrame", callback => { next = callback; return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => { next = null; });
  const coast = releaseScroll(() => cruise, () => velocity, 0.5)(
    { state: { set() {} }, emit() {} },
    { Move: { getPosition: () => position, translate: x => { position = x; } } },
  );
  coast.scroll(0, 0, false, done);
  function advance(ms) {
    const start = position;
    now += ms;
    next?.(now);
    return position - start;
  }
  return { advance, cancel: coast.cancel, done };
}

describe("Image carousel free-drag release", () => {
  it.each([8.33, 16.67])("coasts into the Auto Scroll step at %sms/frame", frame => {
    const motion = flick(-0.58);
    motion.advance(1);
    expect(motion.done).not.toHaveBeenCalled();
    const steps = [];
    while (!motion.done.mock.calls.length && steps.length < 300) steps.push(motion.advance(frame));
    expect(motion.done).toHaveBeenCalledOnce();
    expect(steps[0]).toBeLessThan(-3);
    expect(steps.every(step => step < -0.45)).toBe(true);
    expect(Math.abs(steps.at(-1) + 0.5)).toBeLessThan(0.07);
  });

  it("reverses a backwards flick smoothly and can be caught", () => {
    const motion = flick(0.8);
    const steps = Array.from({ length: 45 }, () => motion.advance(16.67));
    expect(steps[0]).toBeGreaterThan(10);
    expect(steps.at(-1)).toBeLessThan(0);
    expect(steps.filter((step, i) => i && step < 0 && steps[i - 1] >= 0)).toHaveLength(1);
    motion.cancel();
    expect(motion.advance(16.67)).toBe(0);
    expect(motion.done).toHaveBeenCalledOnce();
  });

  it("settles a user-paused flick to rest", () => {
    const motion = flick(-1, false);
    const steps = [];
    while (!motion.done.mock.calls.length && steps.length < 200) steps.push(motion.advance(16.67));
    expect(motion.done).toHaveBeenCalledOnce();
    expect(Math.abs(steps.at(-1))).toBeLessThan(0.07);
    expect(motion.advance(16.67)).toBe(0);
  });
});
