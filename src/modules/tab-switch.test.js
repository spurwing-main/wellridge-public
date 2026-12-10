import { expect, it, vi } from "vitest";
import { initTabSwitch } from "./tab-switch.js";

it("restores the selected tab stop when focus leaves before activation", () => {
  document.body.innerHTML = '<div role="tablist"><button>A</button><button>B</button></div><button>Next</button>';
  const list = document.querySelector('[role="tablist"]');
  const tabs = [...list.children];
  const showPanel = vi.fn();
  const dispose = initTabSwitch(list, tabs, tabs[1], showPanel);
  const focusFirst = vi.spyOn(tabs[0], "focus");
  tabs[1].focus();
  tabs[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  expect(document.activeElement).toBe(tabs[0]);
  expect(focusFirst).toHaveBeenCalledWith({ preventScroll: true });
  expect(tabs[1].getAttribute("aria-selected")).toBe("true");
  expect(showPanel.mock.calls).toEqual([[tabs[1], false]]);
  list.nextElementSibling.focus();
  expect(tabs.map(tab => tab.tabIndex)).toEqual([-1, 0]);
  dispose();
});

it("remeasures the selected button after it wraps and changes height", () => {
  let onResize;
  class ResizeObserver {
    constructor(callback) { onResize = callback; }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", ResizeObserver);
  try {
    document.body.innerHTML = '<div role="tablist"><button>A</button><button>B</button></div>';
    const list = document.querySelector('[role="tablist"]');
    const tabs = [...list.children];
    list.getBoundingClientRect = () => ({ left: 100, top: 200 });
    tabs[1].getBoundingClientRect = () => ({ left: 265, top: 205, width: 162, height: 28 });
    const showPanel = vi.fn();
    const dispose = initTabSwitch(list, tabs, tabs[1], showPanel);
    tabs[1].getBoundingClientRect = () => ({ left: 105, top: 237, width: 182.5, height: 54 });
    onResize();
    const properties = ["--tab-x", "--tab-y", "--tab-width", "--tab-height"];
    expect(properties.map(name => list.style.getPropertyValue(name))).toEqual(["5px", "37px", "182.5px", "54px"]);
    expect(showPanel).toHaveBeenCalledTimes(1);
    dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
