export function initNavMenu(root = document) {
  // Edit nav exposes all the panels at once for the designer.
  const doc = root.ownerDocument ?? root;
  if (doc.querySelector("[data-nav-edit]")) return;
  if (!root.querySelector("[data-nav]")) return;
  const viewport = doc.defaultView.matchMedia("(min-width: 992px)");
  const desktop = () => viewport.matches;
  const pointer = doc.defaultView.matchMedia("(hover: hover) and (pointer: fine)");
  const mouse = () => desktop() && pointer.matches;
  const focusables = (root) =>
    [...root.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
      (el) => !el.closest("[inert]") && el.getClientRects().length,
    );

  for (const nav of root.querySelectorAll("[data-nav]:not([data-nav-ready])")) {
    const menu = nav.querySelector("[data-nav-menu]");
    const toggle = nav.querySelector("[data-nav-toggle]");
    if (!menu || !toggle) continue;
    const triggerOf = (group) => group.querySelector("[data-nav-trigger]");
    const panelOf = (group) => group.querySelector("[data-nav-panel]");
    const groups = [...nav.querySelectorAll("[data-nav-group]")].filter(
      (group) => triggerOf(group) && panelOf(group),
    );
    let openGroup = null;
    let timer;

    groups.forEach((group, index) => {
      const panel = panelOf(group);
      panel.id ||= `nav-panel-${index + 1}`;
      triggerOf(group).setAttribute("aria-controls", panel.id);
    });

    const showGroup = (target) => {
      openGroup = target;
      for (const group of groups) {
        group.dataset.open = String(group === target);
        triggerOf(group).setAttribute("aria-expanded", String(group === target));
      }
    };

    for (const group of groups) {
      const trigger = triggerOf(group);
      const panel = panelOf(group);

      // With a mouse on desktop, hovering opens a group after a short pause and leaving closes it.
      group.addEventListener("mouseenter", () => {
        if (!mouse()) return;
        clearTimeout(timer);
        timer = setTimeout(() => showGroup(group), openGroup ? 0 : 80);
      });
      group.addEventListener("mouseleave", () => {
        if (!mouse()) return;
        clearTimeout(timer);
        timer = setTimeout(() => showGroup(null), 150);
      });

      // A mouse click keeps a hovered group open. Keyboard and touch toggle it.
      trigger.addEventListener("click", (event) => {
        clearTimeout(timer);
        const keyboard = event.detail === 0;
        showGroup(openGroup === group && (keyboard || !mouse()) ? null : group);
      });

      trigger.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowDown") return;
        event.preventDefault();
        showGroup(group);
        requestAnimationFrame(() => focusables(panel)[0]?.focus());
      });

      panel.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const items = focusables(panel);
        const at = items.indexOf(doc.activeElement);
        const next = event.key === "ArrowDown" ? (items[at + 1] ?? items[0]) : (items[at - 1] ?? items.at(-1));
        next?.focus();
      });
    }

    // Phone menu: focus moves into it, stays in the nav while it is open and returns to the
    // button when it closes. The page behind does not scroll (CSS on data-menu-open).
    const menuOpen = () => nav.dataset.menuOpen === "true";
    const setMenu = (open, returnFocus = true) => {
      const wasOpen = menuOpen();
      nav.dataset.menuOpen = String(open);
      toggle.setAttribute("aria-expanded", String(open));
      menu.inert = !desktop() && !open;
      if (open) requestAnimationFrame(() => menuOpen() && focusables(menu)[0]?.focus());
      else {
        clearTimeout(timer);
        showGroup(null);
        if (wasOpen && returnFocus) toggle.focus();
      }
    };

    toggle.setAttribute("aria-controls", menu.id);
    showGroup(null);
    setMenu(false, false);

    toggle.addEventListener("click", () => setMenu(!menuOpen()));

    menu.addEventListener("click", (event) => {
      if (menuOpen() && event.target.closest("a[href]")) setMenu(false, false);
    });

    nav.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || !menuOpen()) return;
      const items = focusables(nav);
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (doc.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0]).focus();
    });

    // Escape closes an open dropdown first, then the phone menu.
    doc.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      clearTimeout(timer);
      if (openGroup) {
        const group = openGroup;
        const hadFocus = group.contains(doc.activeElement);
        showGroup(null);
        if (hadFocus) triggerOf(group).focus();
      } else if (menuOpen()) setMenu(false);
    });

    nav.addEventListener("focusout", () =>
      setTimeout(() => {
        if (desktop() && !nav.contains(doc.activeElement)) showGroup(null);
      }),
    );

    doc.addEventListener("click", (event) => {
      if (desktop() && !nav.contains(event.target)) showGroup(null);
    });

    viewport.addEventListener("change", () => setMenu(false, false));

    nav.setAttribute("data-nav-ready", "");
  }
}
