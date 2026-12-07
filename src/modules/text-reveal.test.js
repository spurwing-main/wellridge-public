import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { bloom, initTextReveal, rise } from "./text-reveal.js";

vi.mock("gsap", () => ({
  gsap: { registerPlugin: vi.fn(), matchMedia: vi.fn(), set: vi.fn(), getProperty: vi.fn(() => 0), timeline: vi.fn() },
}));
vi.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: { maxScroll: vi.fn() } }));

vi.mock("gsap/CustomEase", () => ({ CustomEase: { create: vi.fn(() => t => t) } }));

beforeEach(() => {
  window.history.replaceState(null, "", "/?animations=1");
  vi.stubGlobal("CSS", { supports: () => true });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
  gsap.timeline.mockImplementation(() => ({ fromTo: vi.fn(), to: vi.fn() }));
  gsap.matchMedia.mockImplementation(() => {
    let cleanup;
    return { add: (_, setup) => { cleanup = setup(); }, revert: () => cleanup?.() };
  });
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
  document.body.replaceChildren();
  delete document.fonts;
  document.documentElement.classList.remove("wellridge-ready");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it.each(["/", "/?animations=0", "/?animations=true", "/?animations=", "/?other=1#animations=1"])(
  "leaves text, marked children and whole-card fallbacks untouched at %s",
  async url => {
    window.history.replaceState(null, "", url);
    document.body.innerHTML = `<section data-anim-reveal-trigger>
      <h2 data-anim-reveal="fade">A heading</h2><p data-anim-reveal="up">An intro</p>
      <div data-anim-reveal-group><article data-anim-reveal-item>Whole card</article>
      <article data-anim-reveal-item><p data-anim-reveal>Card text</p></article></div>
    </section>`;
    const original = document.body.innerHTML;
    await initTextReveal();
    await initTextReveal(document.querySelector("section"));
    expect(document.body.innerHTML).toBe(original);
    expect(gsap.registerPlugin).not.toHaveBeenCalled();
    expect(gsap.timeline).not.toHaveBeenCalled();
  }
);

it("honours reduced motion even on the demo URL", async () => {
  window.history.replaceState(null, "", "/?source=review&animations=1");
  vi.stubGlobal("matchMedia", vi.fn(query => ({ matches: query === "(prefers-reduced-motion: reduce)" })));
  document.body.innerHTML = '<h2 data-anim-reveal>Readable heading</h2>';
  await initTextReveal();
  expect(gsap.timeline).not.toHaveBeenCalled();
  expect(document.querySelector("h2").childElementCount).toBe(0);
});

it("waits for fonts, then reveals each marked element once and leaves unmarked content static", async () => {
  document.body.innerHTML = `
    <div class="title" data-anim-reveal><h2 data-anim-reveal>New heading</h2></div>
    <h3 data-anim-reveal="blur">Existing heading</h3><p data-anim-reveal>Marked text</p>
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
  expect(gsap.timeline.mock.calls.map(([options]) => options.scrollTrigger.trigger.tagName)).toEqual(["DIV", "H2", "H3", "P"]);
  expect(document.querySelector(".title > h2")).not.toBeNull();
  expect(document.querySelectorAll("#body-copy span, h4 span")).toHaveLength(0);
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
  document.body.innerHTML = '<h2 data-anim-reveal="lines">Read <a id="more" href="/">more</a></h2>';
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
  document.body.innerHTML = '<h2 data-anim-reveal>Real brands,<br><em>real results in Japan</em></h2>';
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
  document.body.innerHTML = '<h2 data-anim-reveal>Already visible</h2>';
  await initTextReveal();
  expect(gsap.timeline).not.toHaveBeenCalled();
});

it("uses the section trigger and staggers marked items in a group", async () => {
  document.body.innerHTML = `
    <section data-anim-reveal-trigger>
      <div data-anim-reveal-group="0.25" data-anim-reveal-delay="0.5">
        <div data-anim-reveal-item><h2>First</h2></div>
        <div data-anim-reveal-item><h2>Second</h2></div>
      </div>
    </section>`;
  const section = document.querySelector("section");
  await initTextReveal();
  expect(gsap.timeline.mock.calls.map(([options]) => options.scrollTrigger.trigger)).toEqual([section, section]);
  expect(gsap.timeline.mock.results.map(({ value }) => value.fromTo.mock.calls[0][3]))
    .toEqual([bloom.delay + 0.5, bloom.delay + 0.75]);
});

it("schedules the joint Benefits media and title, then the body, with independent grid timing", async () => {
  const grid = (stagger) => `<div data-anim-reveal-group="0.22" data-anim-reveal-stagger="${stagger}">
    ${'<article data-anim-reveal-item="0.06"><div data-anim-reveal><img><h3>Card</h3></div><p data-anim-reveal>Body</p></article>'.repeat(3)}
  </div>`;
  document.body.innerHTML = `<section data-anim-reveal-trigger>${grid("0.16")}${grid("0")}${grid("invalid")}</section>`;
  await initTextReveal();
  const tracks = gsap.timeline.mock.results.map(({ value }) => value.fromTo.mock.calls[0]);
  const offsets = [0,.06,.16,.22,.32,.38, 0,.06,0,.06,0,.06, 0,.06,.22,.28,.44,.50];
  expect(tracks).toHaveLength(offsets.length);
  tracks.forEach(([target,,,delay], i) => {
    expect(target.tagName).toBe(i % 2 ? "P" : "DIV");
    expect(delay).toBeCloseTo(bloom.delay + bloom.groupDelay + offsets[i]);
  });
});

it("preserves standalone reveals on shared section instances with their group and trigger off", async () => {
  document.body.innerHTML = `<section data-anim-reveal-trigger="off">
    <h2 data-anim-reveal>Existing title</h2><div data-anim-reveal-group="off">
      <article data-anim-reveal-item>Static card</article></div><p data-anim-reveal="off">Static CTA</p>
    </section><div data-anim-reveal-group><article data-anim-reveal-item data-anim-reveal="off">Static</article></div>`;
  await initTextReveal();
  expect(gsap.timeline.mock.calls.map(([opts]) => opts.scrollTrigger.trigger.tagName)).toEqual(["H2"]);
});

it.each([
  { fadeDuration: 0.7, bloomDuration: 0.2 },
  { fadeDuration: 0.1, bloomDuration: 0.9 },
])("starts the $fadeDuration s fade and $bloomDuration s bloom together", async timings => {
  const saved = { fadeDuration: bloom.fadeDuration, bloomDuration: bloom.bloomDuration, baseOpacity: bloom.baseOpacity };
  try {
    Object.assign(bloom, timings, { baseOpacity: 0.18 });
    document.body.innerHTML = '<h2 data-anim-reveal>Real brands</h2>';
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
    <section data-anim-reveal-trigger>
      <div id="title" data-anim-reveal="fade"><h2>Services</h2></div>
      <div data-anim-reveal-group="0.20" data-anim-reveal-delay="0.1">
        <article data-anim-reveal-item="0.05"><img id="image" data-anim-reveal><h3 id="first" data-anim-reveal>One</h3><p>Static</p></article>
        <article data-anim-reveal-item><h3>Two</h3><a id="link" data-anim-reveal href="/">Read more</a></article>
        <article data-anim-reveal-item="0.04" data-anim-reveal id="card"><h3 id="third" data-anim-reveal>Three</h3></article>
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
    <div data-anim-reveal-group="0.3" id="grid" data-anim-reveal-delay="0">
      <article data-anim-reveal-item><h3 data-anim-reveal>A</h3></article>
      <article data-anim-reveal-item="0"><h3 data-anim-reveal>B</h3><p data-anim-reveal id="late">Selected copy</p>
        <section data-anim-reveal-trigger id="nested"><blockquote data-anim-reveal>Quote</blockquote><p>Static</p></section>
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
  document.body.innerHTML = '<p>Meet the founder</p><blockquote class="founder-feature_quote" data-anim-reveal>“I started Wellridge…”</blockquote>';
  const quote = document.querySelector("blockquote");
  const original = quote.firstChild;
  await initTextReveal();
  const [{ scrollTrigger, onComplete }] = gsap.timeline.mock.calls[0];
  expect(scrollTrigger.trigger).toBe(quote);
  expect(quote.querySelector("[aria-hidden]")).not.toBeNull();
  onComplete();
  expect(quote.firstChild).toBe(original);
});

it("mixes fade and up on independently marked boxes and media within the same stagger", async () => {
  document.body.innerHTML = `
    <section data-anim-reveal-trigger><div data-anim-reveal-group data-anim-reveal-delay="0">
      <article data-anim-reveal-item="0.1"><figure data-anim-reveal="fade"><img id="image"></figure>
        <button data-anim-reveal="up" style="filter: grayscale(1)">Details</button></article>
    </div></section><img data-anim-reveal="up" id="outside"><p>Static</p>`;
  const image = document.querySelector("#image");
  gsap.getProperty.mockReturnValueOnce(6);
  await initTextReveal();
  const tracks = gsap.timeline.mock.results.map(({value}) => value.fromTo.mock.calls[0]);
  expect(tracks.map(([target]) => target.tagName)).toEqual(["FIGURE", "BUTTON", "IMG"]);
  expect(tracks[1][1]).toMatchObject({ y: 6 + rise.distancePx, filter: "grayscale(1) opacity(0)" });
  expect(tracks[1][2]).toMatchObject({ y: 6, filter: "grayscale(1) opacity(1)", duration: rise.duration });
  expect(tracks[1][3] - tracks[0][3]).toBeCloseTo(0.1);
  expect(document.querySelector("figure").firstElementChild).toBe(image);
  expect(document.querySelector("button").childElementCount).toBe(0);
});

it("can rise on its own when gradient masks are unavailable", async () => {
  vi.stubGlobal("CSS", { supports: () => false });
  document.body.innerHTML = '<div data-anim-reveal="fade">Fade</div><div data-anim-reveal="up">Rise</div>';
  await initTextReveal();
  expect(gsap.timeline).toHaveBeenCalledTimes(1);
  expect(gsap.timeline.mock.results[0].value.fromTo.mock.calls[0][0].textContent).toBe("Rise");
});
