import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { initNavMenu } from "./nav-menu.js";

let doc, menu, toggle, trigger, link, desktop;
beforeEach(() => {
  vi.useFakeTimers();
  desktop = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => desktop);
  vi.stubGlobal("requestAnimationFrame", (fn) => fn());
  // Use a separate document so document-level listeners leave with each fixture.
  const frame = document.createElement("iframe");
  document.body.append(frame);
  doc = frame.contentDocument;
  doc.defaultView.matchMedia = window.matchMedia;
  vi.spyOn(doc.defaultView.HTMLElement.prototype, "getClientRects").mockReturnValue([{}]);
  doc.body.innerHTML = `
    <nav data-nav>
      <button data-nav-toggle>Menu</button>
      <div id="menu" data-nav-menu>
        <div data-nav-group>
          <button data-nav-trigger>Pages</button>
          <div data-nav-panel><a href="#a">A</a><a href="#b">B</a></div>
        </div>
      </div>
    </nav>`;
  menu = doc.getElementById("menu");
  toggle = doc.querySelector("[data-nav-toggle]");
  trigger = doc.querySelector("[data-nav-trigger]");
  link = doc.querySelector("a");
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function key(target, key) {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

it("opens once, handles keyboard navigation and returns focus in two escape steps", () => {
  initNavMenu(doc);
  initNavMenu(doc);
  expect(menu.inert).toBe(true);
  toggle.click();
  expect(doc.activeElement).toBe(trigger);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  key(trigger, "ArrowDown");
  expect(doc.activeElement).toBe(link);
  key(link, "ArrowUp");
  expect(doc.activeElement).toBe(link.nextElementSibling);
  key(doc.activeElement, "Escape");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(doc.activeElement).toBe(trigger);
  key(trigger, "Escape");
  expect(menu.inert).toBe(true);
  expect(doc.activeElement).toBe(toggle);
});

it("resets at the desktop breakpoint and cancels pending hover on escape", () => {
  initNavMenu(doc);
  toggle.click();
  desktop.matches = true;
  desktop.dispatchEvent(new Event("change"));
  expect(menu.inert).toBe(false);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  const group = trigger.parentElement;
  group.dispatchEvent(new MouseEvent("mouseenter"));
  key(trigger, "Escape");
  vi.advanceTimersByTime(100);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  group.dispatchEvent(new MouseEvent("mouseenter"));
  vi.advanceTimersByTime(81);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  doc.body.click();
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

it("leaves the Edit nav page alone", () => {
  doc.body.dataset.navEdit = "";
  initNavMenu(doc);
  expect(doc.querySelector("[data-nav-ready]")).toBeNull();
});
