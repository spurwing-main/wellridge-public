const SPEED = 40;
// Hover eases the row to this share of its speed, as Spurwing's ticker does.
const HOVER = 0.5;
// How quickly the speed eases, in ms. About 95% of the change in 3x this.
const EASE = 250;

const active = new WeakSet();

export function initMarquee(root = document) {
  const cleanups = [...root.querySelectorAll("[data-marquee]:not([data-marquee-ready])")]
    .filter(row => !active.has(row))
    .map(start)
    .filter(Boolean);
  return () => cleanups.forEach((cleanup) => cleanup());
}

function start(row) {
  const track = row.querySelector("[data-marquee-track]");
  if (!track) return;
  const originals = boxes(track);
  if (!originals.length) return;
  active.add(row);
  const speed = Number(row.dataset.marqueeSpeed) || SPEED;
  const reverse = row.dataset.marqueeDirection === "right";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  const state = { hover: false, focus: false, visible: false };
  const sets = [];
  let animation;
  let distance = 0;
  let rate = 1;
  let frame = 0;
  let last = 0;

  const target = () => (state.focus ? 0 : state.hover ? HOVER : 1);

  // Eases the speed towards the target, frame by frame, then stops asking.
  const step = (now) => {
    const t = target();
    rate += (t - rate) * (1 - Math.exp(-(now - last) / EASE));
    if (Math.abs(t - rate) < 0.005) rate = t;
    last = now;
    animation.playbackRate = rate;
    frame = rate === t ? 0 : requestAnimationFrame(step);
  };

  const sync = () => {
    if (!animation) return;
    if (reduced.matches || !state.visible) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (reduced.matches) animation.currentTime = 0;
      animation.pause();
      return;
    }
    animation.play();
    if (frame || rate === target()) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  const measure = () => {
    if (!row.getBoundingClientRect().width) return;
    if (originals.some((item) => !item.getBoundingClientRect().width)) return;
    if (!sets.length) sets.push(copy(originals, track));
    // One set's length, gap included, from where the first copy sits.
    const d = sets[0][0].getBoundingClientRect().left - originals[0].getBoundingClientRect().left;
    if (d <= 0) return;
    const wanted = Math.ceil(row.getBoundingClientRect().width / d);
    while (sets.length < wanted) sets.push(copy(originals, track));
    while (sets.length > wanted) sets.pop().forEach((element) => element.remove());
    if (d === distance) return;
    const keyframes = [{ translate: "0" }, { translate: `-${d}px` }];
    const duration = (d / speed) * 1000;
    if (animation) {
      const old = (distance / speed) * 1000;
      const progress = (animation.currentTime % old) / old;
      animation.effect.setKeyframes(keyframes);
      animation.effect.updateTiming({ duration });
      animation.currentTime = progress * duration;
    } else {
      animation = track.animate(keyframes, {
        duration,
        iterations: Infinity,
        direction: reverse ? "reverse" : "normal",
      });
      row.setAttribute("data-marquee-ready", "");
    }
    distance = d;
    sync();
  };

  const set = (key, value) => {
    state[key] = value;
    sync();
  };

  if (matchMedia("(hover: hover)").matches) {
    track.addEventListener("pointerenter", () => set("hover", true), { signal });
    track.addEventListener("pointerleave", () => set("hover", false), { signal });
  }
  track.addEventListener("focusin", () => set("focus", true), { signal });
  track.addEventListener("focusout", (event) => set("focus", track.contains(event.relatedTarget)), { signal });
  reduced.addEventListener("change", sync, { signal });

  const seen = new IntersectionObserver(([entry]) => set("visible", entry.isIntersecting));
  seen.observe(row);
  const resize = new ResizeObserver(measure);
  for (const element of [row, ...originals]) resize.observe(element);
  measure();

  return () => {
    active.delete(row);
    controller.abort();
    cancelAnimationFrame(frame);
    seen.disconnect();
    resize.disconnect();
    animation?.cancel();
    sets.flat().forEach((element) => element.remove());
    row.removeAttribute("data-marquee-ready");
  };
}

// A whole set of copies, kept from screen readers, the keyboard and id lookups.
function copy(originals, track) {
  return originals.map((original) => {
    const clone = original.cloneNode(true);
    clone.setAttribute("inert", "");
    clone.setAttribute("aria-hidden", "true");
    for (const element of [clone, ...clone.querySelectorAll("[id]")]) element.removeAttribute("id");
    track.append(clone);
    return clone;
  });
}

// The items that move: the track's drawn children, looking through
// display:contents wrappers such as a Collection List's.
function boxes(parent) {
  return [...parent.children].flatMap((child) => {
    const display = getComputedStyle(child).display;
    if (display === "contents") return boxes(child);
    return display === "none" ? [] : [child];
  });
}
