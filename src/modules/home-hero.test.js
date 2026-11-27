import { beforeEach, describe, expect, it } from "vitest";
import { initHomeHero } from "./home-hero.js";

const grow = "grow-in-japan";
const global = "go-global-from-japan";

function setup(lang = "en", query = "") {
  document.documentElement.lang = lang;
  document.documentElement.classList.remove("wf-design-mode");
  window.history.replaceState(null, "", `/${query}`);
  document.body.innerHTML = `
    <section data-home-hero>
      <div role="tablist">
        <button id="grow-tab" role="tab" aria-controls="grow-panel" data-hero-tab="${grow}">Grow in Japan</button>
        <button id="global-tab" role="tab" aria-controls="global-panel" data-hero-tab="${global}">Go global from Japan</button>
      </div>
      <h1 data-hero-heading>Launch your brand in Japan with confidence</h1>
      <div id="grow-panel" role="tabpanel" aria-labelledby="grow-tab" data-hero-panel="${grow}"
        data-hero-title="Launch your brand in Japan with confidence">
        <picture data-hero-picture><img src="/grow.png" alt="Grow in Japan"></picture>
      </div>
      <div id="global-panel" role="tabpanel" aria-labelledby="global-tab" class="hero-home_hidden"
        data-hero-panel="${global}" data-hero-title="Grow your brand outside of Japan" hidden>
        <picture data-hero-picture data-hero-src="/global.png" data-hero-mobile-src="/global-mobile.png"
          data-hero-alt="Go global from Japan"></picture>
      </div>
    </section>
    <a data-home-hero-locale href="/ja/">Japanese</a>`;
}

function tab(audience) {
  return document.querySelector(`[data-hero-tab="${audience}"]`);
}

function panel(audience) {
  return document.querySelector(`[data-hero-panel="${audience}"]`);
}

function key(element, value) {
  element.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true }));
}

describe("Home Hero audiences", () => {
  beforeEach(() => setup());

  it("leaves both audience panels alone on the Designer canvas", () => {
    document.documentElement.classList.add("wf-design-mode");
    initHomeHero();
    tab(global).click();
    expect(document.querySelector("[data-home-hero-ready]")).toBeNull();
    expect(panel(grow).hidden).toBe(false);
    expect(document.querySelector("h1").textContent).toBe("Launch your brand in Japan with confidence");
  });

  it("keeps one heading and defers the inactive photo on fresh English entry", () => {
    initHomeHero();
    expect(tab(grow).getAttribute("aria-selected")).toBe("true");
    expect(panel(global).hidden).toBe(true);
    expect(panel(global).querySelector("img")).toBeNull();
    expect(document.querySelectorAll("h1")).toHaveLength(1);
  });

  it("switches content in place and adds the audience to the actual locale link", () => {
    initHomeHero();
    const address = window.location.href;
    const heading = document.querySelector("h1");
    expect(tab(global).tagName).toBe("BUTTON");
    tab(global).click();
    expect(window.location.href).toBe(address);
    expect(document.querySelector("h1")).toBe(heading);
    expect(heading.textContent).toBe("Grow your brand outside of Japan");
    expect(panel(grow).hidden).toBe(true);
    expect(panel(global).hidden).toBe(false);
    expect(panel(grow).hasAttribute("data-hero-inactive")).toBe(true);
    expect(panel(global).hasAttribute("data-hero-inactive")).toBe(false);
    expect(panel(global).querySelector("img").getAttribute("src")).toBe("/global.png");
    expect(panel(global).querySelector("source").getAttribute("srcset")).toBe("/global-mobile.png");
    expect(document.querySelector("[data-home-hero-locale]").getAttribute("href")).toBe(`/ja/?audience=${global}`);
  });

  it("moves focus with arrows and activates the focused tab with Space", () => {
    initHomeHero();
    tab(grow).focus();
    key(tab(grow), "ArrowRight");
    expect(document.activeElement).toBe(tab(global));
    expect(tab(grow).getAttribute("aria-selected")).toBe("true");
    key(tab(global), " ");
    expect(tab(global).getAttribute("aria-selected")).toBe("true");
    expect(tab(global).tabIndex).toBe(0);
    expect(tab(grow).tabIndex).toBe(-1);
  });

  it.each([
    ["ja-JP", "", global], ["ja", `?audience=${grow}`, grow],
    ["en", `?audience=${global}`, global], ["ja", "?audience=invalid", global],
  ])("selects the expected audience for %s %s", (lang, query, expected) => {
    setup(lang, query);
    initHomeHero();
    expect(tab(expected).getAttribute("aria-selected")).toBe("true");
    expect(panel(expected).hidden).toBe(false);
  });
});
