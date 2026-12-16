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
  vi.useFakeTimers();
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
  vi.useRealTimers();
});

describe("shared nav scroll behaviour", () => {
  it("hides on sustained downward travel, reveals on sustained upward travel, and restores the top mode", () => {
    nav.dataset.wfNavVariant = "cream";
    initNavScroll(document, { signal: controller.signal });
    expect(nav.dataset.navScroll).toBe("top");
    scrollTo(11);
    expect(nav.dataset.navScroll).toBe("top");
    scrollTo(12);
    expect(nav.dataset.navScroll).toBe("shown");
    vi.advanceTimersByTime(200);
    scrollTo(31);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(32);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(21);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(20);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(5);
    scrollTo(24);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(25);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(1);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(0);
    vi.advanceTimersByTime(100);
    expect(nav.dataset.navScroll).toBe("top");
    expect(nav.dataset.wfNavVariant).toBe("cream");
  });

  it("counts the head start from first showing, even if scrolling then stops", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(12);
    vi.advanceTimersByTime(100);
    scrollTo(50);
    vi.advanceTimersByTime(49);
    scrollTo(100);
    expect(nav.dataset.navScroll).toBe("shown");
    vi.advanceTimersByTime(1);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(0);
    vi.advanceTimersByTime(100);
    scrollTo(200);
    vi.advanceTimersByTime(149);
    expect(nav.dataset.navScroll).toBe("shown");
    vi.advanceTimersByTime(1);
    expect(nav.dataset.navScroll).toBe("hidden");
  });

  it("reveals immediately but waits for 100ms at the top before restoring the theme", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(160);
    vi.advanceTimersByTime(150);
    expect(nav.dataset.navScroll).toBe("hidden");
    scrollTo(0);
    expect(nav.dataset.navScroll).toBe("shown");
    vi.advanceTimersByTime(60);
    scrollTo(-5);
    nav.querySelector("a").focus();
    vi.advanceTimersByTime(39);
    expect(nav.dataset.navScroll).toBe("shown");
    vi.advanceTimersByTime(1);
    expect(nav.dataset.navScroll).toBe("top");
  });

  it("stays navy on a quick bounce and starts a fresh wait on the next return", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(12);
    scrollTo(0);
    vi.advanceTimersByTime(80);
    scrollTo(1);
    vi.advanceTimersByTime(50);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(0);
    vi.advanceTimersByTime(99);
    expect(nav.dataset.navScroll).toBe("shown");
    vi.advanceTimersByTime(1);
    expect(nav.dataset.navScroll).toBe("top");
  });

  it("checks the scroll position even when the next frame has not run yet", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(12);
    scrollTo(0);
    vi.advanceTimersByTime(99);
    window.scrollY = 15;
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(1);
    expect(nav.dataset.navScroll).toBe("shown");
  });

  it("discards the pending theme reset on cleanup", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(12);
    scrollTo(0);
    controller.abort();
    vi.advanceTimersByTime(100);
    expect(nav.dataset.navScroll).toBeUndefined();
  });

  it.each([
    ["focus", () => nav.querySelector("a").focus(), "shown"],
    ["menu expansion", () => nav.querySelector("button").setAttribute("aria-expanded", "true"), "shown"],
    ["return to top", () => scrollTo(0), "top"],
    ["pageshow", () => window.dispatchEvent(new Event("pageshow")), "shown"],
    ["abort", () => controller.abort(), undefined],
  ])("cancels a pending first hide on %s", async (_name, interrupt, expected) => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(100);
    vi.advanceTimersByTime(70);
    interrupt();
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    expect(nav.dataset.navScroll).toBe(expected);
  });

  it("cancels a pending hide on reversal and measures the next downward run afresh", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(100);
    scrollTo(99);
    vi.advanceTimersByTime(150);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(118);
    expect(nav.dataset.navScroll).toBe("shown");
    scrollTo(119);
    expect(nav.dataset.navScroll).toBe("hidden");
  });

  it("reveals immediately on focus and stays visible while the menu is open", () => {
    initNavScroll(document, { signal: controller.signal });
    scrollTo(80);
    vi.advanceTimersByTime(150);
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
    vi.advanceTimersByTime(100);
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
    vi.advanceTimersByTime(150);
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
