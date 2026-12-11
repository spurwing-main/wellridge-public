const initialised = new WeakSet();

export function initResourceContents(root = document) {
  const list = root.querySelector('.resource-contents_list[fs-toc-element="table"]');
  const body = root.querySelector('.resource-item-main [fs-toc-element="contents"]');
  if (!list || !body || initialised.has(list)) return;
  initialised.add(list);

  const contents = list.closest(".resource-contents");
  const doc = list.ownerDocument;
  const view = doc.defaultView;
  let entries = [];
  let current;
  let frame;

  function update() {
    frame = undefined;
    if (!entries.length) return;

    // Native anchor jumps use the same clearance below the site header.
    const inset = parseFloat(view.getComputedStyle(doc.documentElement).scrollPaddingTop) || 0;
    let next = entries[0];
    for (const entry of entries) {
      if (entry.target.getBoundingClientRect().top > inset + 1) break;
      next = entry;
    }

    if (current === next.link) return;
    current?.removeAttribute("aria-current");
    next.link.setAttribute("aria-current", "location");
    current = next.link;
  }

  function schedule() {
    if (frame === undefined) frame = view.requestAnimationFrame(update);
  }

  function readLinks() {
    entries = [];
    for (const link of list.querySelectorAll('a[href^="#"]')) {
      let id = link.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        // An authored heading ID may contain a literal percent sign.
      }
      const target = doc.getElementById(id);
      if (target && body.contains(target)) entries.push({ link, target });
    }
    contents.hidden = entries.length === 0;
    schedule();
  }

  // Finsweet can replace the authored template before or after the site boots.
  new MutationObserver(readLinks).observe(list, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["href"],
  });
  new ResizeObserver(schedule).observe(body);
  view.addEventListener("scroll", schedule, { passive: true });
  view.addEventListener("resize", schedule);
  view.addEventListener("pageshow", schedule);
  readLinks();
}
