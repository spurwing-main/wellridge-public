const itemSelector = 'details[data-accordion="item"]';
const groupSelector = '[data-accordion="component"]';
const interactiveSelector = 'a, button, input, select, textarea, [contenteditable]';
const motion = { duration: 240, easing: "cubic-bezier(0.2, 0.7, 0.25, 1)", fill: "both" };
const installed = new WeakMap();

function getGroup(item) {
  const group = item.closest(groupSelector);
  const parentItem = item.parentElement?.closest("details");
  return parentItem && group?.contains(parentItem) ? null : group;
}

function getItemParts(item) {
  const summary = item.firstElementChild;
  const panel = item.querySelector(':scope > [data-accordion="content"]');
  if (summary?.matches('summary[data-accordion="trigger"]') && panel) return { summary, panel };
}

function getInitialOpen(item, firstItems) {
  const group = getGroup(item);
  const firstOpen = group?.getAttribute("data-accordion-first-open")?.trim().toLowerCase();
  if (firstOpen === "false") return false;
  if (firstOpen === "true") {
    if (!firstItems.has(group)) {
      const first = [...group.querySelectorAll(itemSelector)].find(
        (candidate) => !candidate.getAttribute("name") && getGroup(candidate) === group && getItemParts(candidate),
      );
      firstItems.set(group, first);
    }
    return firstItems.get(group) === item;
  }
  // FAQ answers are authored open so they are visible in Webflow's editing canvas.
  return !item.matches(".faq-item > details") && item.open;
}

function settle(record, open) {
  const { item, panel, icon, animations, preference, onMotionChange } = record;
  record.open = open;
  item.open = open;
  if (icon) icon.style.rotate = open ? "180deg" : "0deg";
  panel.toggleAttribute("inert", record.authoredInert);
  record.animations = [];
  preference?.removeEventListener("change", onMotionChange);
  animations.forEach((animation) => animation.cancel());
}

function setOpen(record, open, animate = true) {
  const { item, summary, panel, icon, animations, preference } = record;
  if (!open && panel.contains(item.ownerDocument.activeElement)) summary.focus();
  if (!animate || preference?.matches || typeof panel.animate !== "function") {
    settle(record, open);
    return;
  }

  const startHeight = item.open ? panel.getBoundingClientRect().height : 0;
  const startAngle = animations.length && icon
    ? getComputedStyle(icon).rotate.replace("none", "0deg")
    : item.open ? "180deg" : "0deg";

  record.animations = [];
  animations.forEach((animation) => animation.cancel());
  record.open = open;
  // Leave the native details open until the closing panel has finished moving.
  item.open = true;
  panel.toggleAttribute("inert", !open || record.authoredInert);
  const endHeight = open ? panel.getBoundingClientRect().height : 0;

  try {
    const heightTrack = panel.animate([
      { height: `${startHeight}px`, overflow: "hidden" },
      { height: `${endHeight}px`, overflow: "hidden" },
    ], motion);
    record.animations.push(heightTrack);
    if (icon) {
      record.animations.push(icon.animate([
        { rotate: startAngle }, { rotate: open ? "180deg" : "0deg" },
      ], motion));
    }
    const finish = () => {
      if (record.animations[0] === heightTrack) settle(record, open);
    };
    heightTrack.onfinish = finish;
    heightTrack.oncancel = finish;
    preference?.addEventListener("change", record.onMotionChange);
  } catch {
    settle(record, open);
  }
}

function closePeers(record, animate) {
  const group = getGroup(record.item);
  if (!group || group.getAttribute("data-accordion-close-others")?.trim().toLowerCase() === "false") return;
  for (const item of group.querySelectorAll(itemSelector)) {
    const peer = installed.get(item);
    if (peer && peer !== record && peer.open && getGroup(item) === group) {
      setOpen(peer, false, animate);
    }
  }
}

export function initAccordions(root = document) {
  const doc = root.ownerDocument ?? root;
  if (doc.documentElement?.classList.contains("wf-design-mode")) return;

  const preference = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const firstItems = new Map();
  const items = [...root.querySelectorAll(itemSelector)];
  if (root.matches?.(itemSelector)) items.unshift(root);

  for (const item of items) {
    // A native name group closes peers immediately. Leave that mode to HTML.
    if (installed.has(item) || item.getAttribute("name")) continue;
    const parts = getItemParts(item);
    if (!parts) continue;
    const { summary, panel } = parts;
    const icon = summary.querySelector('[data-accordion="icon"]');
    const open = getInitialOpen(item, firstItems);
    const record = {
      item, summary, panel, icon, preference,
      open,
      authoredInert: panel.hasAttribute("inert"),
      animations: [],
      onMotionChange: () => {
        if (preference.matches) settle(record, record.open);
      },
    };
    installed.set(item, record);
    setOpen(record, open, false);

    summary.addEventListener("click", (event) => {
      if (event.defaultPrevented || !event.cancelable) return;
      const control = event.target.closest?.(interactiveSelector);
      if (control && summary.contains(control)) return;
      event.preventDefault();
      const open = !record.open;
      if (open) closePeers(record, true);
      setOpen(record, open);
    });

    item.addEventListener("toggle", () => {
      if (item.open === record.open || (item.open && record.animations.length)) return;
      if (item.open) closePeers(record, false);
      setOpen(record, item.open, false);
    });
  }
}
