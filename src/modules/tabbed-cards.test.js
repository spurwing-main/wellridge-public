import { expect, it, vi } from "vitest";
import { initTabbedCards } from "./tabbed-cards.js";

it("only mounts tabs when both card slots have content, independently of footer actions", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({
    matches: true, addEventListener() {}, removeEventListener() {},
  }));
  try {
    const panel = label => `<div data-tab-panel><h3 data-tab-label>${label}</h3>
      <div class="compact-image-cards_row"><div class="u-display-contents"></div></div></div>`;
    document.body.innerHTML = `<section data-tabbed-cards>
      <div class="tabbed-cards_header"><h2>Section</h2></div>
      <div class="tabbed-cards_panels">${panel("First")}${panel("Second")}</div>
      <div class="compact-image-cards_actions"><button>Book</button></div></section>`;
    const [first, second] = document.querySelectorAll(".compact-image-cards_row > div");
    const tabs = () => document.querySelectorAll('[role="tab"]');
    second.append(document.createElement("article"));
    initTabbedCards();
    expect(tabs()).toHaveLength(0);
    first.append(document.createElement("article"));
    await Promise.resolve();
    expect(tabs()).toHaveLength(2);
    tabs()[1].click();
    second.replaceChildren();
    await Promise.resolve();
    expect(tabs()).toHaveLength(0);
    expect(first.closest("[data-tab-panel]").hidden).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
