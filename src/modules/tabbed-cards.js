import { initTabSwitch } from "./tab-switch.js";

const mounted = new WeakMap();
let sequence = 0;

function mount(section, body, panels, rows) {
  const doc = section.ownerDocument;
  const view = doc.defaultView;
  const header = section.querySelector(".tabbed-cards_header");
  const heading = header?.querySelector("h2");
  const labels = panels.map(panel => panel.querySelector("[data-tab-label]"));
  if (!heading || labels.some(label => !label?.textContent.trim())) return;

  const prefix = `tabbed-cards-${++sequence}`;
  const originalHeadingId = heading.id;
  if (!heading.id) heading.id = `${prefix}-heading`;
  const list = doc.createElement("div");
  list.className = "tabbed-cards_switch";
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-labelledby", heading.id);
  const motion = view.matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = view.matchMedia("(max-width: 767px)");
  const group = doc.createElement("div");
  group.className = "tabbed-cards_group";
  let selected = 0;
  let animation;
  let targetHeight;

  const tabs = labels.map((label, index) => {
    const tab = doc.createElement("button");
    tab.type = "button";
    tab.id = `${prefix}-tab-${index + 1}`;
    tab.textContent = label.textContent.trim();
    tab.setAttribute("role", "tab");
    const panel = panels[index];
    panel.id = `${prefix}-panel-${index + 1}`;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    tab.setAttribute("aria-controls", panel.id);
    label.hidden = true;
    list.append(tab);
    return tab;
  });

  function showPanel(tab, animate) {
    const returnToCards = animate && mobile.matches &&
      rows[selected].getBoundingClientRect().top < list.getBoundingClientRect().bottom - 1;
    const from = animate ? body.getBoundingClientRect().height : 0;
    animation?.cancel();
    selected = tabs.indexOf(tab);
    panels.forEach((panel, index) => { panel.hidden = index !== selected; });
    if (!animate) return;
    targetHeight = panels[selected].getBoundingClientRect().height;
    if (!motion.matches && body.animate && Math.abs(from - targetHeight) >= 1) {
      // The underlying layout stays auto. Cancelling or finishing restores natural flow.
      animation = body.animate(
        [{ height: `${from}px`, overflow: "clip" }, { height: `${targetHeight}px`, overflow: "clip" }],
        { duration: 240, easing: "cubic-bezier(.25,.1,.25,1)" }
      );
    }
    if (returnToCards) {
      // Scrolling up can reveal the fixed Nav even when it was hidden at activation.
      const nav = doc.querySelector(".header [data-wellridge-nav]");
      const navHeight = nav?.getBoundingClientRect().height ?? 0;
      const switchClearance = parseFloat(view.getComputedStyle(list).scrollMarginBlockStart) || 0;
      const gap = parseFloat(view.getComputedStyle(body).marginBlockStart) || 0;
      const targetTop = navHeight + switchClearance + list.getBoundingClientRect().height + gap;
      const delta = rows[selected].getBoundingClientRect().top - targetTop;
      if (delta < 0) view.scrollBy({ top: delta, behavior: "instant" });
    }
  }

  // Give the sticky control the full card group as its boundary, ahead of any footer.
  header.before(group);
  group.append(header, body);
  header.append(list);
  const disposeSwitch = initTabSwitch(list, tabs, tabs[0], showPanel);
  const observer = new view.ResizeObserver(() => {
    if (animation?.playState === "running" &&
        Math.abs(panels[selected].getBoundingClientRect().height - targetHeight) > 1) animation.cancel();
  });
  for (const panel of panels) observer.observe(panel);
  const reduceMotion = () => { if (motion.matches) animation?.cancel(); };
  motion.addEventListener("change", reduceMotion);

  return () => {
    disposeSwitch();
    observer.disconnect();
    motion.removeEventListener("change", reduceMotion);
    animation?.cancel();
    list.remove();
    group.replaceWith(header, body);
    if (!originalHeadingId) heading.removeAttribute("id");
    panels.forEach((panel, i) => {
      panel.hidden = false;
      labels[i].hidden = false;
      for (const attr of ["role", "aria-labelledby", "tabindex", "id"]) panel.removeAttribute(attr);
    });
  };
}

export function initTabbedCards(root = document) {
  const doc = root.ownerDocument ?? root;
  const view = doc.defaultView;
  if (!view?.ResizeObserver || !view.matchMedia) return;
  for (const section of root.querySelectorAll("[data-tabbed-cards]")) {
    if (mounted.has(section)) continue;
    const body = section.querySelector(".tabbed-cards_panels");
    const panels = [...(body?.querySelectorAll(":scope > [data-tab-panel]") ?? [])];
    const rows = panels.map(panel => panel.querySelector(":scope > .compact-image-cards_row"));
    if (rows.length !== 2 || rows.some(row => !row)) continue;
    let unmount;
    function sync() {
      const editing = doc.documentElement.matches(".wf-design-mode:not(.wf-preview-mode)");
      // The saved Webflow slot wrapper can remain even after its last card is removed.
      const bothPopulated = rows.every(row => row.querySelector(":not(.u-display-contents)"));
      if (editing || !bothPopulated) {
        unmount?.();
        unmount = undefined;
      } else if (!unmount) {
        unmount = mount(section, body, panels, rows);
      }
    }
    sync();
    const observer = new view.MutationObserver(sync);
    observer.observe(doc.documentElement, { attributes: true, attributeFilter: ["class"] });
    for (const row of rows) observer.observe(row, { childList: true, subtree: true });
    mounted.set(section, observer);
  }
}
