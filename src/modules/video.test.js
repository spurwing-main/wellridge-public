import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { initVideo } from "./video.js";

const observers = [];
const video = (src) => `
  <div data-video data-video-src="${src}" data-video-title="Example">
    <img data-video-poster src="/poster.webp">
    <a data-video-link href="${src}">Watch video</a>
    <button data-video-play></button>
  </div>`;

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback) { observers.push(callback); }
    observe() {}
    disconnect() {}
  });
});

afterEach(() => {
  observers.length = 0;
  document.body.replaceChildren();
  document.head.querySelectorAll('[src*="/plyr/"], [href*="/plyr/"]').forEach(el => el.remove());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shares one lazy Plyr download and only plays the requested video", async () => {
  document.body.innerHTML = video("https://youtu.be/abc") + video("https://vimeo.com/123");
  const play = vi.fn();
  const players = [];
  vi.stubGlobal("Plyr", class {
    constructor(element, options) { players.push({ element, options }); }
    once(event, callback) { if (event === "ready") callback(); }
    play() { play(); }
  });
  initVideo();
  initVideo();
  expect(observers).toHaveLength(1);
  expect(document.head.querySelector('[src*="/plyr/"]')).toBeNull();
  observers[0]([{ isIntersecting: true }]);
  const buttons = document.querySelectorAll("[data-video-play]");
  buttons[0].click();
  expect(document.head.querySelectorAll('[src*="/plyr/"]')).toHaveLength(1);
  expect(document.head.querySelectorAll('[href*="/plyr/"]')).toHaveLength(1);
  document.head.querySelector('[src*="/plyr/"]').dispatchEvent(new Event("load"));
  await Promise.resolve();
  expect(play).toHaveBeenCalledTimes(1);
  expect(players[0].element.dataset.plyrEmbedId).toBe("abc");
  expect(players[0].options.youtube.noCookie).toBe(true);
  buttons[1].click();
  await Promise.resolve();
  expect(players[1].element.dataset.plyrEmbedId).toBe("123");
  expect(players[1].options.vimeo.dnt).toBe(true);
  expect(document.head.querySelectorAll('[src*="/plyr/"]')).toHaveLength(1);
});

it("restores the poster and watch link if the player fails to load", async () => {
  document.body.innerHTML = video("/example.mp4");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  initVideo();
  document.querySelector("[data-video-play]").click();
  document.head.querySelector('[src*="/plyr/"]').dispatchEvent(new Event("error"));
  await Promise.resolve();
  expect(document.querySelector("[data-video-ready]")).toBeNull();
  expect(document.querySelector("[data-video-link]").style.display).toBe("");
  expect(document.querySelector("[data-video-poster]").style.display).toBe("");
});

it("keeps background video muted and pauses offscreen or with reduced motion", () => {
  document.body.innerHTML = '<div data-video-background data-video-background-src="/loop.mp4"></div>';
  const motion = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => motion);
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  initVideo();
  initVideo();
  const target = document.querySelector("[data-video-background]");
  expect(target.querySelectorAll("video")).toHaveLength(1);
  expect(target.querySelector("video").muted).toBe(true);
  observers[0]([{ target, isIntersecting: true }]);
  expect(play).toHaveBeenCalledTimes(1);
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  expect(pause).toHaveBeenCalledTimes(1);
  observers[0]([{ target, isIntersecting: false }]);
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  expect(play).toHaveBeenCalledTimes(1);
});
