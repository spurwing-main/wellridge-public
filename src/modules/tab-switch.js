// The switch owns focus, selection and the indicator. Each section owns its panels.
export function initTabSwitch(list, tabs, initialTab, showPanel) {
  const view = list.ownerDocument.defaultView;
  const listeners = new view.AbortController();
  const options = { signal: listeners.signal };
  let selected;

  function setTabStop(tab) {
    for (const option of tabs) option.tabIndex = option === tab ? 0 : -1;
  }

  function positionIndicator() {
    const origin = list.getBoundingClientRect();
    const rect = selected.getBoundingClientRect();
    list.style.setProperty("--tab-x", `${rect.left - origin.left - list.clientLeft}px`);
    list.style.setProperty("--tab-y", `${rect.top - origin.top - list.clientTop}px`);
    list.style.setProperty("--tab-width", `${rect.width}px`);
    list.style.setProperty("--tab-height", `${rect.height}px`);
  }

  function select(tab, animate) {
    setTabStop(tab);
    if (selected === tab) return;
    selected = tab;
    for (const option of tabs) option.setAttribute("aria-selected", String(option === tab));
    showPanel(tab, animate);
    positionIndicator();
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => select(tab, true), options);
    tab.addEventListener("keydown", event => {
      const destinations = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (Object.hasOwn(destinations, event.key)) {
        event.preventDefault();
        const next = tabs[destinations[event.key]];
        setTabStop(next);
        next.focus({ preventScroll: true });
      } else if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        select(tab, true);
      }
    }, options);
  }
  list.addEventListener("focusout", event => {
    if (!list.contains(event.relatedTarget)) setTabStop(selected);
  }, options);

  select(initialTab, false);
  const observer = view.ResizeObserver && new view.ResizeObserver(positionIndicator);
  if (observer) {
    list.setAttribute("data-tab-switch", "");
    for (const node of [list, ...tabs]) observer.observe(node, { box: "border-box" });
  }
  return () => {
    listeners.abort();
    observer?.disconnect();
    list.removeAttribute("data-tab-switch");
    for (const name of ["--tab-x", "--tab-y", "--tab-width", "--tab-height"]) {
      list.style.removeProperty(name);
    }
  };
}
