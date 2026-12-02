import { beforeEach, describe, expect, it } from "vitest";
import { initHomeHero } from "./home-hero.js";

const grow = "in";
const global = "out";

function setup(lang = "en", query = "") {
  document.documentElement.lang = lang;
  document.documentElement.classList.remove("wf-design-mode");
  window.history.replaceState(null, "", `/${query}`);
  document.body.innerHTML = `
    <section data-home-hero>
      <div role="tablist">
        <button id="home-hero-tab-in" role="tab" aria-controls="home-hero-panel-in" data-hero-tab="${grow}">Grow in Japan</button>
        <button id="home-hero-tab-out" role="tab" aria-controls="home-hero-panel-out" data-hero-tab="${global}">Go global from Japan</button>
      </div>
      <h1 data-hero-heading>Launch your brand in Japan with confidence</h1>
      <div id="home-hero-panel-in" role="tabpanel" aria-labelledby="home-hero-tab-in" data-hero-panel="${grow}"
        data-hero-title="Launch your brand in Japan with confidence">
        <picture data-hero-picture><img src="/grow.png" alt="Grow in Japan"></picture>
      </div>
      <div id="home-hero-panel-out" role="tabpanel" aria-labelledby="home-hero-tab-out" class="hero-home_hidden"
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
    const photo = panel(global).querySelector("img");
    expect(photo.getAttribute("src")).toBe("/global.png");
    expect(photo.hasAttribute("width")).toBe(false);
    expect(photo.hasAttribute("height")).toBe(false);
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

  it("crossfades slotted content with one H1 and ignores a stale finish after a reversal", () => {
    document.querySelector("h1").remove();
    const tracks = [];
    for (const key of [grow, global]) {
      const item = panel(key);
      item.innerHTML = `<div><h1 data-hero-heading><em>${key}</em></h1></div>`;
      item.animate = item.firstElementChild.animate = (frames, timing) => {
        const track = { frames, timing, cancel() {} };
        tracks.push(track);
        return track;
      };
    }
    const title = panel(grow).querySelector("h1");
    const emphasis = title.firstChild;
    initHomeHero();
    expect(tracks).toHaveLength(0);

    tab(global).click();
    expect(tracks.map(t => t.frames.map(f => f.opacity))).toEqual([[1, 0], [0, 1]]);
    expect(tracks.map(t => t.timing.duration)).toEqual([240, 240]);
    expect(panel(grow).hidden).toBe(false);
    expect(panel(grow).inert).toBe(true);
    expect(panel(grow).getAttribute("aria-hidden")).toBe("true");
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(panel(grow).contains(emphasis)).toBe(true);

    tab(grow).click();
    tracks[0].onfinish();
    expect(panel(grow).hidden).toBe(false);
    expect(panel(grow).inert).toBe(false);
    expect(tab(grow).getAttribute("aria-selected")).toBe("true");
    expect(panel(grow).querySelector("h1")).toBe(title);
    expect(title.firstChild).toBe(emphasis);
    tracks[2].onfinish();
    expect(panel(global).hidden).toBe(true);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
  });

  it.each([
    ["ja-JP", "", global], ["ja", `?audience=${grow}`, grow],
    ["en", `?audience=${global}`, global], ["ja", "?audience=invalid", global],
    ["ja", "?audience=grow-in-japan", global], ["en", "?audience=go-global-from-japan", grow],
  ])("selects the expected audience for %s %s", (lang, query, expected) => {
    setup(lang, query);
    initHomeHero();
    expect(tab(expected).getAttribute("aria-selected")).toBe("true");
    expect(panel(expected).hidden).toBe(false);
  });
});
