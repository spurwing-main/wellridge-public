// Keep the library off pages and breakpoints that only need the CSS layout.
// Both dev and the pinned release serve this module beside the site bundle.
const loadCarousel = () => import(new URL("./image-carousel-runtime.js", import.meta.url).href);
const installed = new WeakMap();

function observeCarousel(root, track, list) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const pause = { requested: false };
  let instance;
  let mount;
  let originals = [];
  let loading = false;
  let failed = false;
  let disposed = false;
  let frame = 0;

  const size = new ResizeObserver(schedule);
  size.observe(track);
  const contents = new MutationObserver(schedule);
  contents.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset", "hidden"] });

  function schedule() {
    if (!frame && !disposed) frame = requestAnimationFrame(reconcile);
  }

  async function reconcile() {
    frame = 0;
    if (disposed) return;
    const children = Array.from(list.children).filter(el => !el.classList.contains("splide__slide--clone"));
    // A Webflow slot should render the slide instances directly inside the list.
    const photos = children.every(el => el.matches(".img-carousel_slide"))
      ? children.filter(el => el.getClientRects().length)
      : [];
    if (photos.length !== originals.length || photos.some((el, i) => el !== originals[i])) {
      instance?.destroy();
      instance = null;
      if (originals[0]) size.unobserve(originals[0]);
      if (photos[0]) size.observe(photos[0]);
      originals = photos;
    }

    const first = photos[0]?.getBoundingClientRect();
    const last = photos.at(-1)?.getBoundingClientRect();
    const overflow = photos.length > 1 && first.width > 0 && last.right - first.left > list.clientWidth + 1;
    if (!overflow || motion.matches) {
      instance?.destroy();
      instance = null;
    }
    track.tabIndex = overflow && !instance ? 0 : -1;
    if (!overflow || motion.matches || instance || loading || failed) return;
    try {
      if (mount) {
        instance = mount(root, track, list, photos, pause);
        track.tabIndex = -1;
      } else {
        loading = true;
        ({ mountCarousel: mount } = await loadCarousel());
        // Counts, width and motion preferences can change during the import.
        schedule();
      }
    } catch (error) {
      failed = true;
      console.warn("[imageCarousel] Using native horizontal scrolling.", error);
    } finally {
      loading = false;
    }
  }

  motion.addEventListener("change", schedule);
  reconcile();
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    size.disconnect();
    contents.disconnect();
    motion.removeEventListener("change", schedule);
    instance?.destroy();
    installed.delete(root);
  };
}

export function initImageCarousels(scope = document) {
  const doc = scope.ownerDocument || scope;
  if (doc.documentElement?.classList.contains("wf-design-mode")) return;
  const cleanups = [];
  for (const root of scope.querySelectorAll(".img-carousel")) {
    if (installed.has(root)) continue;
    const track = root.querySelector(":scope > .img-carousel_track");
    const list = track?.querySelector(":scope > .img-carousel_list");
    if (list) {
      const cleanup = observeCarousel(root, track, list);
      installed.set(root, cleanup);
      cleanups.push(cleanup);
    }
  }
  return () => cleanups.forEach(cleanup => cleanup());
}
