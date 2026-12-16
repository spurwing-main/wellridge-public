const themeDistance = 12;
const hideDistance = 20;
const showDistance = 12;
const firstHideDelay = 150;
const themeRestoreDelay = 100;

function trackNav(nav, signal) {
  const document = nav.ownerDocument;
  const view = document.defaultView;
  function position() {
    const scroller = document.scrollingElement ?? document.documentElement;
    const bottom = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    return Math.min(bottom, Math.max(0, view.scrollY));
  }
  let previous = position();
  let directionStart = previous;
  let direction = 0;
  let frame;
  let firstHideAfter;
  let hideTimer;
  let restoreTimer;

  function cancelHide() {
    view.clearTimeout(hideTimer);
    hideTimer = undefined;
  }

  function cancelRestore() {
    view.clearTimeout(restoreTimer);
    restoreTimer = undefined;
  }

  function setState(state) {
    const current = nav.dataset.navScroll;
    if (state === current) return;
    if (current === "top" && state === "shown") {
      firstHideAfter = view.performance.now() + firstHideDelay;
    } else {
      firstHideAfter = undefined;
    }
    nav.dataset.navScroll = state;
  }

  function show() {
    cancelHide();
    previous = position();
    directionStart = previous;
    direction = 0;
    const atOpeningTheme = !nav.dataset.navScroll || nav.dataset.navScroll === "top";
    if (previous > 0) cancelRestore();
    if (atOpeningTheme && previous < themeDistance) {
      setState("top");
      return;
    }

    // Reveal straight away, but let a brief bounce at the top stay navy.
    setState("shown");
    if (previous === 0 && restoreTimer === undefined) {
      restoreTimer = view.setTimeout(() => {
        restoreTimer = undefined;
        if (position() === 0) setState("top");
      }, themeRestoreDelay);
    }
  }

  function isLocked() {
    return nav.contains(document.activeElement)
      || nav.querySelector('[data-nav-toggle][aria-expanded="true"], [data-nav-trigger][aria-expanded="true"]');
  }

  function update() {
    const y = position();
    if (y === 0 || isLocked()) {
      show();
      return;
    }

    if (nav.dataset.navScroll === "top") {
      if (y < themeDistance) {
        previous = y;
        return;
      }
      setState("shown");
    }
    const nextDirection = Math.sign(y - previous);
    if (nextDirection && nextDirection !== direction) {
      direction = nextDirection;
      directionStart = previous;
    }

    if (direction < 0 && hideTimer !== undefined) cancelHide();
    // A single scroll can cross both thresholds. Count the first 20px from the theme change.
    const hideStart = firstHideAfter === undefined ? directionStart : Math.max(themeDistance, directionStart);
    if (direction === 1 && y - hideStart >= hideDistance && nav.dataset.navScroll === "shown") {
      const remaining = (firstHideAfter ?? 0) - view.performance.now();
      if (remaining <= 0) {
        cancelHide();
        setState("hidden");
      } else if (hideTimer === undefined) {
        hideTimer = view.setTimeout(() => {
          hideTimer = undefined;
          update();
        }, Math.ceil(remaining));
      }
    }
    if (direction === -1 && directionStart - y >= showDistance) setState("shown");
    previous = y;
  }

  function onScroll() {
    if (restoreTimer !== undefined && view.scrollY > 0) cancelRestore();
    if (frame === undefined) {
      frame = view.requestAnimationFrame(() => {
        frame = undefined;
        update();
      });
    }
  }

  const menuObserver = new view.MutationObserver(show);
  menuObserver.observe(nav, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
  nav.addEventListener("focusin", show, { signal });
  view.addEventListener("scroll", onScroll, { passive: true, signal });
  view.addEventListener("pageshow", show, { signal });
  signal?.addEventListener("abort", () => {
    cancelHide();
    cancelRestore();
    menuObserver.disconnect();
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    delete nav.dataset.navScroll;
  }, { once: true });

  show();
}

export function initNavScroll(root = document, { signal } = {}) {
  if (signal?.aborted || root.documentElement?.classList.contains("wf-design-mode")) return;
  for (const nav of root.querySelectorAll("[data-wellridge-nav]:not([data-nav-scroll])")) {
    trackNav(nav, signal);
  }
}
