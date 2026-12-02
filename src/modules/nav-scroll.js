const hideDistance = 20;
const showDistance = 12;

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

  function setState(state) {
    if (nav.dataset.navScroll !== state) nav.dataset.navScroll = state;
  }

  function show() {
    previous = position();
    directionStart = previous;
    direction = 0;
    setState(previous === 0 ? "top" : "shown");
  }

  function isLocked() {
    return nav.contains(document.activeElement)
      || nav.querySelector('[data-nav-toggle][aria-expanded="true"], [data-nav-trigger][aria-expanded="true"]');
  }

  function update() {
    frame = undefined;
    const y = position();
    if (y === 0 || isLocked()) {
      show();
      return;
    }

    if (nav.dataset.navScroll === "top") setState("shown");
    const nextDirection = Math.sign(y - previous);
    if (nextDirection && nextDirection !== direction) {
      direction = nextDirection;
      directionStart = previous;
    }

    if (direction === 1 && y - directionStart >= hideDistance) setState("hidden");
    if (direction === -1 && directionStart - y >= showDistance) setState("shown");
    previous = y;
  }

  function onScroll() {
    if (frame === undefined) frame = view.requestAnimationFrame(update);
  }

  const menuObserver = new view.MutationObserver(show);
  menuObserver.observe(nav, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
  nav.addEventListener("focusin", show, { signal });
  view.addEventListener("scroll", onScroll, { passive: true, signal });
  view.addEventListener("pageshow", show, { signal });
  signal?.addEventListener("abort", () => {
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
