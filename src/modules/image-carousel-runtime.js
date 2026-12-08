import { Splide } from "@splidejs/splide";
import { releaseScroll } from "./image-carousel-coast.js";
import { AutoScroll } from "@splidejs/splide-extension-auto-scroll";

// Splide Auto Scroll expresses cruise speed in pixels per animation frame.
const cruiseStep = 0.5;

const english = {
  gallery: "Photo gallery", previous: "Previous photo", next: "Next photo",
  play: "Start automatic scrolling", pause: "Pause automatic scrolling",
  carousel: "carousel", slide: "slide", slideLabel: "%s of %s",
};
const japanese = {
  gallery: "フォトギャラリー", previous: "前の写真", next: "次の写真",
  play: "自動スクロールを開始", pause: "自動スクロールを一時停止",
  carousel: "カルーセル", slide: "スライド", slideLabel: "%s枚目（全%s枚）",
};

function button(label, icon, action) {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", label);
  el.textContent = icon;
  el.addEventListener("click", action);
  return el;
}

export function mountCarousel(root, track, list, photos, pause) {
  const labels = /^ja\b/i.test(root.closest("[lang]")?.lang || "") ? japanese : english;
  const controls = document.createElement("div");
  controls.className = "img-carousel_controls";
  // Splide removes inline styles and accessibility attributes during destroy.
  // Restore the authored Webflow markup when returning to the static layout.
  // Editor classes are the stable hooks. Supply the vendor class tokens even
  // when Webflow omits a custom class attribute on a rendered instance.
  const aliases = [[root, "splide"], [track, "splide__track"], [list, "splide__list"],
    ...Array.from(list.children, el => [el, "splide__slide"])];
  const previousClasses = aliases.map(([el, name]) => el.classList.contains(name));
  const photoSet = new Set(photos);
  const authored = [root, track, list, ...list.children].map(el => ({
    el,
    id: el.getAttribute("id"),
    attributes: Array.from(el.attributes)
      .filter(attr => /^(aria-|role$|style$|tabindex$)/.test(attr.name))
      .map(attr => [attr.name, attr.value]),
  }));
  const firstOffset = track.scrollLeft;
  let visible = false;
  let pointerId = null;
  let samples = [];
  // Splide periodically resets its drag sample. An up event immediately
  // after that reset can report zero even on a fast flick.
  function sample(event) {
    samples = samples.filter(point => event.timeStamp - point.time <= 100);
    samples.push({ x: event.clientX, time: event.timeStamp });
  }
  function releaseVelocity() {
    if (samples.length < 2) return 0;
    const first = samples[0];
    const last = samples.at(-1);
    return (last.x - first.x) / Math.max(1, last.time - first.time);
  }
  let resumeFrame = 0;
  const canCruise = () => visible && !document.hidden && !pause.requested;
  // Six clones per end cover the widest five-photo viewport and its seam.
  const splide = new Splide(root, {
    type: "loop", autoWidth: true, gap: "var(--img-carousel-gap)", clones: 6,
    padding: "var(--img-carousel-inset)",
    drag: "free", snap: false, pagination: false, arrows: false,
    live: true, role: root.getAttribute("role") || "group", label: root.getAttribute("aria-label") || labels.gallery,
    i18n: { carousel: labels.carousel, slide: labels.slide, slideLabel: labels.slideLabel },
    autoScroll: { autoStart: false, speed: cruiseStep, pauseOnHover: false, pauseOnFocus: false },
  });

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const toggle = button(labels.pause, "", () => {
    pause.requested = !pause.requested;
    if (pause.requested) splide.Components.Scroll.cancel();
    sync();
  });
  toggle.className = "img-carousel_toggle";
  function go(direction) {
    pause.requested = true;
    sync();
    splide.Components.Scroll.cancel();
    splide.go(direction);
  }
  controls.append(toggle, button(labels.previous, "←", () => go("<")), button(labels.next, "→", () => go(">")));

  function sync(resumeNow = false) {
    const auto = splide.Components.AutoScroll;
    cancelAnimationFrame(resumeFrame);
    toggle.toggleAttribute("data-paused", pause.requested);
    toggle.setAttribute("aria-label", pause.requested ? labels.play : labels.pause);
    if (pointerId !== null || !canCruise() || !splide.state.is(Splide.STATES.IDLE)) {
      auto.pause();
      return;
    }
    // Allow a cancelled Auto Scroll tick to drain before restarting its loop.
    const play = () => {
      if (pointerId === null && canCruise() && splide.state.is(Splide.STATES.IDLE)) auto.play();
    };
    if (resumeNow) play();
    else resumeFrame = requestAnimationFrame(play);
  }

  const inView = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) splide.Components.Scroll.cancel();
    sync();
  });
  function release(event) {
    if (pointerId === null || (event.pointerId != null && event.pointerId !== pointerId)) return;
    if (event.type === "pointerup") sample(event);
    else samples = [];
    pointerId = null;
    sync();
  }

  function destroy() {
    const hadFocus = controls.contains(document.activeElement);
    listeners.abort();
    inView.disconnect();
    splide.off("scrolled moved dragged");
    splide.destroy(true);
    cancelAnimationFrame(resumeFrame);
    controls.remove();
    root.removeAttribute("data-carousel-active");
    root.classList.remove("is-initialized", "is-overflow");
    aliases.forEach(([el, name], i) => el.classList.toggle(name, previousClasses[i]));
    for (const { el, id, attributes } of authored) {
      if (id === null) el.removeAttribute("id");
      else el.id = id;
      for (const [name, value] of attributes) el.setAttribute(name, value);
    }
    if (hadFocus) {
      track.tabIndex = -1;
      track.focus({ preventScroll: true });
    }
  }

  root.setAttribute("data-carousel-active", "");
  track.scrollLeft = 0;
  try {
    aliases.forEach(([el, name]) => el.classList.toggle(name, name !== "splide__slide" || photoSet.has(el)));
    splide.mount({ AutoScroll, Scroll: releaseScroll(canCruise, releaseVelocity, cruiseStep) });
    const { Move, AutoScroll: auto } = splide.Components;
    auto.pause();
    if (firstOffset) Move.translate(Move.getPosition() - firstOffset);
    root.append(controls);
    if (root.contains(document.activeElement)) pause.requested = true;
    track.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      pointerId = event.pointerId;
      // Let Splide determine the axis afresh on touchstart. Otherwise a new
      // vertical swipe during a previous coast is treated as a horizontal drag.
      splide.Components.Scroll.cancel();
      samples = [];
      sample(event);
      sync();
    }, { ...options, capture: true });
    window.addEventListener("pointermove", event => {
      if (event.pointerId === pointerId) sample(event);
    }, { ...options, passive: true });
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    window.addEventListener("blur", release, options);
    root.addEventListener("focusin", event => {
      if (event.target.matches(":focus-visible")) {
        pause.requested = true;
        sync();
      }
    }, options);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) splide.Components.Scroll.cancel();
      sync();
    }, options);
    splide.on("scrolled", () => sync(true));
    splide.on("moved dragged", () => sync());
    inView.observe(root);
    sync();
    return { destroy };
  } catch (error) {
    destroy();
    throw error;
  }
}
