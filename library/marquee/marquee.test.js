import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initMarquee } from "./marquee.js";

// jsdom has no layout, animations or observers, so the tests supply them: each
// .item is ITEM wide with `gap` between, and the row is `rowWidth` wide.
const ITEM = 100;
let rowWidth;
let gap;
let widths;
let media;
let resizers;
let watchers;
let animations;
let frames;
let now;

function rect(left, width) {
	return { left, width, right: left + width, top: 0, bottom: 0, height: 0, x: left, y: 0 };
}

beforeEach(() => {
	rowWidth = 300;
	gap = 20;
	widths = ITEM;
	media = {
		"(prefers-reduced-motion: reduce)": query(false),
		"(hover: hover)": query(true),
	};
	resizers = [];
	watchers = [];
	animations = [];
	frames = new Map();
	now = 0;
	let id = 0;
	vi.stubGlobal("requestAnimationFrame", (callback) => {
		frames.set(++id, callback);
		return id;
	});
	vi.stubGlobal("cancelAnimationFrame", (key) => frames.delete(key));
	vi.spyOn(performance, "now").mockImplementation(() => now);

	vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function () {
		if (this.matches("[data-marquee]")) return rect(0, rowWidth);
		const track = this.closest("[data-marquee-track]");
		const index = [...track.querySelectorAll(".item")].indexOf(this);
		return rect(index * (ITEM + gap), widths);
	});
	vi.stubGlobal("matchMedia", (text) => media[text]);
	vi.stubGlobal(
		"ResizeObserver",
		class {
			constructor(callback) {
				this.callback = callback;
				this.connected = true;
				resizers.push(this);
			}
			observe() {}
			disconnect() {
				this.connected = false;
			}
		},
	);
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(callback) {
				this.callback = callback;
				this.connected = true;
				watchers.push(this);
			}
			observe() {
				this.callback([{ isIntersecting: true }]);
			}
			disconnect() {
				this.connected = false;
			}
		},
	);
	Element.prototype.animate = function (keyframes, options) {
		const animation = {
			keyframes,
			options,
			currentTime: 0,
			playbackRate: 1,
			playState: "running",
			effect: {
				setKeyframes: (next) => (animation.keyframes = next),
				updateTiming: (timing) => Object.assign(animation.options, timing),
			},
			play: () => (animation.playState = "running"),
			pause: () => (animation.playState = "paused"),
			cancel: () => (animation.playState = "idle"),
		};
		animations.push(animation);
		return animation;
	};
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	delete Element.prototype.animate;
	document.body.innerHTML = "";
});

function query(matches) {
	const listeners = [];
	return {
		matches,
		addEventListener: (type, listener, { signal } = {}) => {
			listeners.push(listener);
			signal?.addEventListener("abort", () => listeners.splice(listeners.indexOf(listener), 1));
		},
		change(next) {
			this.matches = next;
			listeners.forEach((listener) => listener());
		},
		get listeners() {
			return listeners.length;
		},
	};
}

function mount(attributes = "", track = `<a class="item" id="a" href="/a">A</a><a class="item" href="/b">B</a>`) {
	document.body.innerHTML = `
		<div data-marquee ${attributes}>
			<div data-marquee-track>${track}</div>
		</div>`;
	const cleanup = initMarquee(document);
	const row = document.querySelector("[data-marquee]");
	return {
		cleanup,
		row,
		track: row.querySelector("[data-marquee-track]"),
		items: () => [...row.querySelectorAll(".item")],
		copies: () => [...row.querySelectorAll(".item[inert]")],
		animation: () => animations.at(-1),
	};
}

const resize = () => resizers.forEach((observer) => observer.callback());

// Runs the waiting animation frames, `ms` apart, until none are left.
function tick(ms = 1000, limit = 100) {
	while (frames.size && limit--) {
		now += ms;
		const waiting = [...frames.values()];
		frames.clear();
		waiting.forEach((callback) => callback(now));
	}
}

describe("marquee", () => {
	it("adds whole copies that are inert, hidden from screen readers and without ids", () => {
		const { row, copies } = mount();
		expect(copies()).toHaveLength(4);
		for (const copy of copies()) {
			expect(copy.getAttribute("aria-hidden")).toBe("true");
			expect(copy.hasAttribute("id")).toBe(false);
		}
		expect(document.querySelectorAll("#a")).toHaveLength(1);
		expect(row.querySelector("#a").hasAttribute("inert")).toBe(false);
		expect(row.hasAttribute("data-marquee-ready")).toBe(true);
	});

	it("adds sets until the track covers the row plus one set, and removes them when it shrinks", () => {
		const { copies } = mount();
		// One set is 240px; a 300px row needs 2 copies.
		expect(copies()).toHaveLength(4);
		rowWidth = 1000;
		resize();
		expect(copies()).toHaveLength(10);
		rowWidth = 200;
		resize();
		expect(copies()).toHaveLength(2);
	});

	it("moves one set's length, gap included, at the set speed", () => {
		const { animation } = mount('data-marquee-speed="60"');
		expect(animation().keyframes).toEqual([{ translate: "0" }, { translate: "-240px" }]);
		expect(animation().options).toMatchObject({ duration: 4000, iterations: Infinity, direction: "normal" });
	});

	it("does not round the distance", () => {
		gap = 12.5;
		const { animation } = mount();
		expect(animation().keyframes[1].translate).toBe("-225px");
		expect(animation().options.duration).toBe(5625);
	});

	it("runs the other way for data-marquee-direction=right", () => {
		const { animation } = mount('data-marquee-direction="right"');
		expect(animation().options.direction).toBe("reverse");
	});

	it("keeps its place in the loop when the distance changes", () => {
		const { animation } = mount();
		animation().currentTime = 6000 + 1500; // a quarter into the second loop
		gap = 60; // one set is now 320px, 8000ms
		resize();
		expect(animations).toHaveLength(1);
		expect(animation().keyframes[1].translate).toBe("-320px");
		expect(animation().options.duration).toBe(8000);
		expect(animation().currentTime).toBe(2000);
	});

	it("looks through display:contents wrappers such as a Collection List", () => {
		const { copies, animation } = mount(
			"",
			`<div style="display: contents"><div style="display: contents">
				<div class="item">A</div><div class="item">B</div><div class="item">C</div>
			</div></div>`,
		);
		expect(copies()).toHaveLength(3);
		expect(animation().keyframes[1].translate).toBe("-360px");
	});

	it("waits until the items and the row have a width", () => {
		widths = 0;
		const { copies, row } = mount();
		expect(animations).toHaveLength(0);
		expect(copies()).toHaveLength(0);
		expect(row.hasAttribute("data-marquee-ready")).toBe(false);
		widths = ITEM;
		rowWidth = 0;
		resize();
		expect(animations).toHaveLength(0);
		rowWidth = 300;
		resize();
		expect(animations).toHaveLength(1);
	});
});

describe("marquee speed", () => {
	it("eases to half speed on hover and back, where the device can hover", () => {
		const { track, animation } = mount();
		track.dispatchEvent(new Event("pointerenter"));
		tick(250, 1);
		// One time constant in: part of the way from 1 to 0.5, not a jump.
		expect(animation().playbackRate).toBeCloseTo(1 - 0.5 * (1 - Math.exp(-1)), 5);
		tick();
		expect(animation().playbackRate).toBe(0.5);
		expect(animation().playState).toBe("running");
		track.dispatchEvent(new Event("pointerleave"));
		tick();
		expect(animation().playbackRate).toBe(1);
		expect(frames.size).toBe(0);
	});

	it("ignores hover on touch screens", () => {
		media["(hover: hover)"] = query(false);
		const { track, animation } = mount();
		track.dispatchEvent(new Event("pointerenter"));
		tick();
		expect(animation().playbackRate).toBe(1);
	});

	it("eases to a stop while keyboard focus is inside", () => {
		const { row, animation } = mount();
		const link = row.querySelector("#a");
		link.focus();
		tick();
		expect(animation().playbackRate).toBe(0);
		link.blur();
		tick();
		expect(animation().playbackRate).toBe(1);
	});

	it("pauses off screen and keeps its speed", () => {
		const { track, animation } = mount();
		track.dispatchEvent(new Event("pointerenter"));
		tick();
		watchers[0].callback([{ isIntersecting: false }]);
		expect(animation().playState).toBe("paused");
		expect(frames.size).toBe(0);
		watchers[0].callback([{ isIntersecting: true }]);
		expect(animation().playState).toBe("running");
		expect(animation().playbackRate).toBe(0.5);
	});

	it("stays still at the start under reduced motion, and follows the setting live", () => {
		media["(prefers-reduced-motion: reduce)"] = query(true);
		const { animation } = mount();
		expect(animation().playState).toBe("paused");
		expect(animation().currentTime).toBe(0);
		media["(prefers-reduced-motion: reduce)"].change(false);
		expect(animation().playState).toBe("running");
		media["(prefers-reduced-motion: reduce)"].change(true);
		expect(animation().playState).toBe("paused");
	});
});

describe("marquee teardown", () => {
	it("cancels the animation, removes the copies, observers and listeners", () => {
		const { cleanup, row, track, items, animation } = mount();
		track.dispatchEvent(new Event("pointerenter"));
		cleanup();
		expect(frames.size).toBe(0);
		expect(animation().playState).toBe("idle");
		expect(items()).toHaveLength(2);
		expect(row.hasAttribute("data-marquee-ready")).toBe(false);
		expect(resizers.every((observer) => !observer.connected)).toBe(true);
		expect(watchers.every((observer) => !observer.connected)).toBe(true);
		expect(media["(prefers-reduced-motion: reduce)"].listeners).toBe(0);
	});
});
