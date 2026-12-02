import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { bloom, initTextReveal } from "./text-reveal.js";

vi.mock("gsap", () => ({
  gsap: { registerPlugin: vi.fn(), matchMedia: vi.fn(), set: vi.fn(), timeline: vi.fn() },
}));
vi.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: { maxScroll: vi.fn() } }));

vi.mock("gsap/CustomEase", () => ({ CustomEase: { create: vi.fn(() => t => t) } }));

beforeEach(() => {
  vi.stubGlobal("CSS", { supports: () => true });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
  gsap.timeline.mockImplementation(() => ({ fromTo: vi.fn(), to: vi.fn() }));
  gsap.matchMedia.mockImplementation(() => {
    let cleanup;
    return { add: (_, setup) => { cleanup = setup(); }, revert: () => cleanup?.() };
  });
});

afterEach(() => {
  document.body.replaceChildren();
  delete document.fonts;
  document.documentElement.classList.remove("wellridge-ready");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("waits for fonts, then reveals each marked heading once and leaves paragraphs static", async () => {
  document.body.innerHTML = `
    <div class="title" data-text-reveal><h2 data-text-reveal>New heading</h2></div>
    <h3 data-text-reveal="blur">Existing heading</h3><p data-text-reveal>Marked text</p>
    <p id="body-copy">Static intro</p><h4>Unmarked</h4>`;
  let loaded;
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: Object.assign(new EventTarget(), { ready: new Promise(resolve => { loaded = resolve; }) }),
  });
  const initial = document.body.innerHTML;
  const starts = [initTextReveal(), initTextReveal(document.querySelector("h2"))];
  expect(document.body.innerHTML).toBe(initial);
  expect(gsap.timeline).not.toHaveBeenCalled();
  loaded();
  await Promise.all(starts);
  expect(gsap.timeline.mock.calls.map(([options]) => options.scrollTrigger.trigger.tagName)).toEqual(["H2", "H3"]);
  expect(document.querySelector(".title > h2")).not.toBeNull();
  expect(document.querySelectorAll("p span, h4 span")).toHaveLength(0);
  const { scrollTrigger } = gsap.timeline.mock.calls[0][0];
  const [, start, tween, position] = gsap.timeline.mock.results[0].value.fromTo.mock.calls[0];
  expect(start["--wr-bloom-edge"]).toBe(`${-bloom.blurLeadPct}%`);
  expect(tween.duration).toBe(bloom.bloomDuration);
  expect(position).toBe(bloom.delay);
  expect(parseFloat(tween["--wr-bloom-edge"])).toBeGreaterThanOrEqual(100 + Math.max(bloom.featherPct, bloom.blurTrailPct));
  expect(scrollTrigger.once).toBe(true);
  const bounds = vi.spyOn(scrollTrigger.trigger, "getBoundingClientRect");
  bounds.mockReturnValue({ top: window.innerHeight });
  ScrollTrigger.maxScroll.mockReturnValue(2000);
  expect(scrollTrigger.start()).toBeCloseTo(window.innerHeight * (1 - bloom.triggerAtPct / 100) - 1);
  ScrollTrigger.maxScroll.mockReturnValue(0);
  expect(scrollTrigger.start()).toBeLessThan(0);
});

it("restores the same inline link and its focus when reached during the reveal", async () => {
  document.body.innerHTML = '<h2 data-text-reveal="lines">Read <a id="more" href="/">more</a></h2>';
  const heading = document.querySelector("h2");
  const link = heading.querySelector("a");
  const markup = heading.innerHTML;
  await initTextReveal(heading);
  expect(document.querySelectorAll("#more")).toHaveLength(1);
  link.focus();
  expect(heading.innerHTML).toBe(markup);
  expect(document.activeElement).toBe(link);
});

it("fades the whole multiline heading under the radial mask and restores the original on completion", async () => {
  document.body.innerHTML = '<h2 data-text-reveal>Real brands,<br><em>real results in Japan</em></h2>';
  const heading = document.querySelector("h2");
  const markup = heading.innerHTML;
  const emphasis = heading.querySelector("em");
  await initTextReveal(heading);
  const sharp = heading.querySelector(":scope > span:not([aria-hidden])");
  const soft = heading.lastElementChild;
  const fade = gsap.timeline.mock.results[0].value.to;
  if (bloom.baseOpacity > 0) {
    const base = heading.firstElementChild;
    expect(base.innerHTML).toBe(markup);
    expect(base.getAttribute("aria-hidden")).toBe("true");
    expect(base.style.maskImage).toBe("");
    expect(base.style.opacity).toBe("0");
    expect(fade).toHaveBeenCalledWith(base, expect.objectContaining({
      opacity: bloom.baseOpacity,
      duration: bloom.fadeDuration,
    }), bloom.delay);
  } else {
    expect(heading.children).toHaveLength(2);
    expect(fade).not.toHaveBeenCalled();
  }
  expect(sharp.style.maskImage).toContain(`radial-gradient(${bloom.shape} farthest-corner at ${bloom.origin}`);
  expect(sharp.querySelector("em")).toBe(emphasis);
  expect(soft.getAttribute("aria-hidden")).toBe("true");
  expect(soft.inert).toBe(true);
  expect(soft.innerHTML).toBe(markup);
  expect(soft.style.filter).toBe(`blur(${bloom.blurPx}px)`);
  expect(soft.style.opacity).toBe(String(bloom.blurOpacity));
  gsap.timeline.mock.calls[0][0].onComplete();
  expect(heading.innerHTML).toBe(markup);
  expect(heading.querySelector("em")).toBe(emphasis);
});

it("leaves visible headings alone after the loader timeout", async () => {
  document.documentElement.classList.add("wellridge-ready");
  document.body.innerHTML = '<h2 data-text-reveal>Already visible</h2>';
  await initTextReveal();
  expect(gsap.timeline).not.toHaveBeenCalled();
});

it("uses the section trigger and staggers marked items in a group", async () => {
  document.body.innerHTML = `
    <section data-text-reveal-trigger>
      <div data-text-reveal-group="0.25" data-text-reveal-delay="0.5">
        <div data-text-reveal-item><h2>First</h2></div>
        <div data-text-reveal-item><h2>Second</h2></div>
      </div>
    </section>`;
  const section = document.querySelector("section");
  await initTextReveal();
  expect(gsap.timeline.mock.calls.map(([options]) => options.scrollTrigger.trigger)).toEqual([section, section]);
  expect(gsap.timeline.mock.results.map(({ value }) => value.fromTo.mock.calls[0][3]))
    .toEqual([bloom.delay + 0.5, bloom.delay + 0.75]);
});

it.each([
  { fadeDuration: 0.7, bloomDuration: 0.2 },
  { fadeDuration: 0.1, bloomDuration: 0.9 },
])("starts the $fadeDuration s fade and $bloomDuration s bloom together", async timings => {
  const saved = { fadeDuration: bloom.fadeDuration, bloomDuration: bloom.bloomDuration, baseOpacity: bloom.baseOpacity };
  try {
    Object.assign(bloom, timings, { baseOpacity: 0.18 });
    document.body.innerHTML = '<h2 data-text-reveal>Real brands</h2>';
    await initTextReveal();
    const timeline = gsap.timeline.mock.results[0].value;
    const [, fade, fadeStart] = timeline.to.mock.calls[0];
    const [,, mask, maskStart] = timeline.fromTo.mock.calls[0];
    expect([fade.duration, mask.duration]).toEqual([timings.fadeDuration, timings.bloomDuration]);
    expect(fadeStart).toBe(maskStart);
  } finally {
    Object.assign(bloom, saved);
  }
});

it("uses the section trigger and staggers only the marked parts of each card", async () => {
  document.body.innerHTML = `
    <section data-text-reveal-trigger>
      <div data-text-reveal><h2 id="title">Services</h2></div>
      <div data-text-reveal-group="0.20" data-text-reveal-delay="0.1">
        <article data-text-reveal-item="0.05"><img id="image" data-text-reveal><h3 id="first" data-text-reveal>One</h3><p>Static</p></article>
        <article data-text-reveal-item><h3>Two</h3><a id="link" data-text-reveal href="/">Read more</a></article>
        <article data-text-reveal-item="0.04" data-text-reveal id="card"><h3 id="third" data-text-reveal>Three</h3></article>
      </div>
    </section>`;
  const trigger = document.querySelector("section");
  const originalLink = document.querySelector("#link");
  await initTextReveal();
  const tracks = gsap.timeline.mock.results.map(({ value }) => value.fromTo.mock.calls[0]);
  expect(tracks.map(([node]) => node.id)).toEqual(["title", "image", "first", "link", "card", "third"]);
  const offsets = [0, 0.1, 0.15, 0.3, 0.5, 0.54];
  tracks.forEach((track, i) => expect(track[3]).toBeCloseTo(bloom.delay + offsets[i]));
  expect(gsap.timeline.mock.calls.every(([opts]) => opts.scrollTrigger.trigger === trigger)).toBe(true);
  expect(document.querySelector("#link")).toBe(originalLink);
  expect(document.querySelector("p").childElementCount).toBe(0);
  expect(document.querySelector("#card > h3").id).toBe("third");
  await initTextReveal(trigger);
  expect(gsap.timeline).toHaveBeenCalledTimes(6);
});

it("keeps group offsets on subtree init, supports zero stagger and isolates nested triggers", async () => {
  document.body.innerHTML = `
    <div data-text-reveal-group="0.3" id="grid" data-text-reveal-delay="0">
      <article data-text-reveal-item><h3 data-text-reveal>A</h3></article>
      <article data-text-reveal-item="0"><h3 data-text-reveal>B</h3><p data-text-reveal id="late">Selected copy</p>
        <section data-text-reveal-trigger id="nested"><blockquote data-text-reveal>Quote</blockquote><p data-text-reveal>Static</p></section>
      </article>
    </div>`;
  await initTextReveal(document.querySelector("#late"));
  expect(gsap.timeline.mock.calls[0][0].scrollTrigger.trigger.id).toBe("grid");
  expect(gsap.timeline.mock.results[0].value.fromTo.mock.calls[0][3]).toBeCloseTo(bloom.delay + 0.3);
  await initTextReveal(document.querySelector("#nested"));
  expect(gsap.timeline.mock.calls[1][0].scrollTrigger.trigger.id).toBe("nested");
  expect(gsap.timeline.mock.results[1].value.fromTo.mock.calls[0][3]).toBe(bloom.delay);
  expect(gsap.timeline).toHaveBeenCalledTimes(2);
});

it("animates the marked founder blockquote on its own and restores its text", async () => {
  document.body.innerHTML = '<p>Meet the founder</p><blockquote class="founder-feature_quote" data-text-reveal>“I started Wellridge…”</blockquote>';
  const quote = document.querySelector("blockquote");
  const original = quote.firstChild;
  await initTextReveal();
  const [{ scrollTrigger, onComplete }] = gsap.timeline.mock.calls[0];
  expect(scrollTrigger.trigger).toBe(quote);
  expect(quote.querySelector("[aria-hidden]")).not.toBeNull();
  onComplete();
  expect(quote.firstChild).toBe(original);
});
