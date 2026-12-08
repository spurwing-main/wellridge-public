import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { modules } from "./index.js";

function row(id, { open = false, body = '<a href="#answer">Answer</a>' } = {}) {
  return `<details id="${id}" data-accordion="item" ${open ? "open" : ""}>
    <summary data-accordion="trigger">Question <span data-accordion="icon" aria-hidden="true">↓</span></summary>
    <div data-accordion="content">${body}</div>
  </details>`;
}

function faqRow(id) {
  return `<div class="faq-item">${row(id, { open: true })}</div>`;
}

function getRow(id) {
  const item = document.getElementById(id);
  const [summary, panel] = item.children;
  const icon = summary.lastElementChild;
  return { item, summary, panel, icon };
}

function mount(html) {
  document.body.innerHTML = html;
  modules.find((module) => module.name === "accordions").init(document);
}

let motion;
let animations;

beforeEach(() => {
  motion = new EventTarget();
  motion.matches = false;
  vi.stubGlobal("matchMedia", () => motion);
  animations = [];
  vi.stubGlobal("getComputedStyle", () => ({ rotate: "none" }));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ height: 80 });
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: function (frames, options) {
      const animation = { element: this, frames, options, cancel: vi.fn(), onfinish: null, oncancel: null };
      animations.push(animation);
      return animation;
    },
  });
});

afterEach(() => {
  document.documentElement.classList.remove("wf-design-mode");
  delete HTMLElement.prototype.animate;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it("starts authored-open FAQs closed without animation and leaves other disclosures as authored", () => {
  mount(`<div data-accordion="component">${faqRow("one")}${faqRow("two")}</div>
    ${faqRow("standalone")}${row("other", { open: true })}`);

  expect(["one", "two", "standalone", "other"].map((id) => getRow(id).item.open))
    .toEqual([false, false, false, true]);
  expect(getRow("one").icon.style.rotate).toBe("0deg");
  expect(animations).toHaveLength(0);

  getRow("one").summary.click();
  expect(animations[0].frames.map(({ height }) => height)).toEqual(["0px", "80px"]);
});

it("honours each group's first-open setting without resetting items on reinitialisation", () => {
  mount(`<div data-accordion="component" data-accordion-first-open="True">
      <details data-accordion="item" open><summary>Unmanaged</summary></details>
      ${row("first", { body: row("nested", { open: true }) })}${faqRow("second")}
    </div><div data-accordion="component" data-accordion-first-open="False">
      ${row("fourth", { open: true })}${faqRow("fifth")}
    </div>`);

  expect(["first", "nested", "second", "fourth", "fifth"].map((id) => getRow(id).item.open))
    .toEqual([true, true, false, false, false]);
  expect(animations).toHaveLength(0);

  motion.matches = true;
  getRow("second").summary.click();
  modules.find((module) => module.name === "accordions").init(document);
  expect(["first", "second"].map((id) => getRow(id).item.open)).toEqual([false, true]);
});

it("keeps the authored open state in Webflow Design mode", () => {
  document.documentElement.classList.add("wf-design-mode");
  mount(`<div data-accordion="component" data-accordion-first-open="False">
    ${faqRow("one")}${faqRow("two")}
  </div>`);

  expect(["one", "two"].map((id) => getRow(id).item.open)).toEqual([true, true]);
  expect(getRow("one").icon.style.rotate).toBe("");
});

it("animates panel height and a half turn in both directions while keeping native state", () => {
  mount(row("one"));
  const { item, summary, panel, icon } = getRow("one");
  expect(item.open).toBe(false);
  summary.click();
  expect(item.open).toBe(true);
  expect(animations[0].frames.map(({ height }) => height)).toEqual(["0px", "80px"]);
  expect(animations[1]).toMatchObject({ element: icon, frames: [{ rotate: "0deg" }, { rotate: "180deg" }] });
  animations[0].onfinish();
  panel.querySelector("a").focus();
  summary.click();
  expect(item.open).toBe(true);
  expect(panel.hasAttribute("inert")).toBe(true);
  expect(document.activeElement).toBe(summary);
  expect(animations[2].frames.map(({ height }) => height)).toEqual(["80px", "0px"]);
  expect(animations[3].frames).toEqual([{ rotate: "180deg" }, { rotate: "0deg" }]);
  animations[2].onfinish();
  expect(item.open).toBe(false);
  expect(panel.hasAttribute("inert")).toBe(false);
});

it("reverses from the current visual height and ignores a superseded finish", () => {
  mount(row("one"));
  const { item, summary, panel } = getRow("one");
  summary.click();
  const finishOpening = animations[0].onfinish;
  vi.spyOn(panel, "getBoundingClientRect").mockReturnValueOnce({ height: 38 });
  summary.click();
  expect(animations[0].cancel).toHaveBeenCalledOnce();
  expect(animations[2].frames.map(({ height }) => height)).toEqual(["38px", "0px"]);
  finishOpening();
  expect(panel.hasAttribute("inert")).toBe(true);
  summary.click();
  animations[4].onfinish();
  expect(item.open).toBe(true);
  expect(panel.hasAttribute("inert")).toBe(false);
});

it("closes only peers in a single-open group and supports nested and multi-open accordions", () => {
  motion.matches = true;
  mount(`<div data-accordion="component">
    ${row("one", { open: true, body: row("nested") })}${row("two")}
  </div><div data-accordion="component" data-accordion-close-others="False">
    ${row("three", { open: true })}${row("four")}
  </div>`);
  getRow("nested").summary.click();
  expect(getRow("one").item.open).toBe(true);
  getRow("two").summary.click();
  getRow("four").summary.click();
  expect(["one", "two", "three", "four"].map((id) => getRow(id).item.open)).toEqual([false, true, true, true]);
  expect(animations).toHaveLength(0);
});

it("settles in-flight motion when the system switches to reduced motion", () => {
  mount(row("one", { open: true }));
  const { item, summary, panel } = getRow("one");
  summary.click();
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  expect(item.open).toBe(false);
  expect(panel.hasAttribute("inert")).toBe(false);
  expect(animations[0].cancel).toHaveBeenCalledOnce();
});
