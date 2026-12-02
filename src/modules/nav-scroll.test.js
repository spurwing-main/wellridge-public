import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initNavScroll } from "./nav-scroll.js";

let nav;
let controller;
let frames;

function scrollTo(y) {
  window.scrollY = y;
  window.dispatchEvent(new Event("scroll"));
  frames.splice(0).forEach(callback => callback());
}

beforeEach(() => {
  document.body.innerHTML = `<nav data-wellridge-nav>
    <button class="nav_toggle" data-nav-toggle aria-expanded="false">Menu</button><a href="/">Home</a>
  </nav><main tabindex="-1"></main>`;
  nav = document.querySelector("nav");
  controller = new AbortController();
  frames = [];
  window.scrollY = 0;
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(2000);
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => frames.push(callback));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => { frames = []; });
});

afterEach(() => {
  controller.abort();
  vi.restoreAllMocks();
});

describe("shared nav scroll behaviour", () => {
  it("hides on sustained downward travel, reveals on sustained upward travel, and restores the top mode", () => {
    nav.dataset.wfNavVariant = "cream";
    initNavScroll(document, { signal: controller.signal });
    expect(nav.dataset.navScroll).toBe("top");
    scrollTo(4);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(28);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(24);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(14);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(19);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(0);
    expect(nav.dataset.navScroll).toBe("top");
    expect(nav.dataset.wfNavVariant).toBe("cream");
  });

  it("reveals immediately on focus and stays visible while the menu is open", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(80);
    expect(nav.dataset.navScroll).toBe("hidden");
    nav.querySelector("a").focus();
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(140);
    expect(nav.dataset.navScroll).toBe("shown");
    const menu = nav.querySelector("button");
    menu.setAttribute("aria-expanded", "true");
    document.querySelector("main").focus();
    scrollTo(200);
    expect(nav.dataset.navScroll).toBe("shown");
    menu.setAttribute("aria-expanded", "false");
    scrollTo(235);
    expect(nav.dataset.navScroll).toBe("hidden");
  });

  it("shows a restored scroll position and resets after returning from browser history", () => {
    window.scrollY = 90;
    initNavScroll(document, { signal: controller.signal });
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(150);
    expect(nav.dataset.navScroll).toBe("hidden");
    window.dispatchEvent(new Event("pageshow"));
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(-15);
    expect(nav.dataset.navScroll).toBe("top");
  });

  it("initialises once and stops updating after cleanup", () => {
    initNavScroll(document, { signal: controller.signal });
    initNavScroll(document, { signal: controller.signal });
    window.dispatchEvent(new Event("scroll"));
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
    controller.abort();
    scrollTo(100);
    expect(nav.dataset.navScroll).toBeUndefined();
  });

  it("ignores elastic scrolling past the bottom edge", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(1400);
    scrollTo(1450);
    scrollTo(1400);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(1387);
    expect(nav.dataset.navScroll).toBe("shown");
  });

  it("starts a fresh scroll measurement when the menu closes", async () => {
    initNavScroll(document, { signal: controller.signal });
    const menu = nav.querySelector("button");
    menu.setAttribute("aria-expanded", "true");
    await Promise.resolve();
    window.scrollY = 150;
    menu.setAttribute("aria-expanded", "false");
    await Promise.resolve();
    scrollTo(155);
    expect(nav.dataset.navScroll).toBe("shown");
  });
});
