import { Splide } from "@splidejs/splide";

const decayMs = 180;

// Keep Splide's native drag tracking and replace its free-scroll coast.
// A release works in either direction and can be caught mid-flight.
export function releaseScroll(canCruise, releaseVelocity, cruiseStep) {
  return (splide, { Move }) => {
    let frame = 0;
    let finish;

    function cancel() {
      if (!finish) return;
      cancelAnimationFrame(frame);
      const done = finish;
      finish = null;
      splide.state.set(Splide.STATES.IDLE);
      done();
      splide.emit("scrolled");
    }

    function scroll(_destination, _duration, _snap, done) {
      cancel();
      let velocity = Math.max(-3, Math.min(3, releaseVelocity()));
      const released = performance.now();
      let previous = released;
      let frameMs = 1000 / 60;
      finish = done;
      splide.state.set(Splide.STATES.SCROLLING);
      splide.emit("scroll");

      function step(now) {
        const dt = Math.min(32, Math.max(1, now - previous));
        // The first callback can land within a millisecond of pointerup.
        // Only complete frames describe the display's current refresh rate.
        if (previous !== released) frameMs += (dt - frameMs) * 0.25;
        previous = now;
        const target = canCruise() ? -cruiseStep / frameMs : 0;
        const difference = velocity - target;
        const decay = Math.exp(-dt / decayMs);
        const distance = target * dt + difference * decayMs * (1 - decay);
        Move.translate(Move.getPosition() + distance);
        velocity = target + difference * decay;
        if (now - released > 50 && Math.abs(difference * frameMs) < 0.06) cancel();
        else frame = requestAnimationFrame(step);
      }
      frame = requestAnimationFrame(step);
    }
    return { scroll, cancel, destroy: cancel };
  };
}
