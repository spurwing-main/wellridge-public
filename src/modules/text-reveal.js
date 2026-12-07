import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export const bloom = {
	bloomDuration: 0.8, // Seconds for the mask to travel across the heading.
	fadeDuration: 0.8, // Seconds for the whole heading to reach baseOpacity.
	delay: 0, // Seconds after the scroll trigger.
	groupDelay: 0.12, // Seconds from the section reveal to the first item in a group.
	stagger: 0.12, // Seconds between consecutive cards.
	itemStagger: 0.06, // Seconds between marked elements inside one card.
	ease: [0.32, 0.16, 0.72, 1], // Cubic Bézier [x1, y1, x2, y2] or a GSAP name such as "power1.in".
	triggerAtPct: 75, // Distance from the top of the viewport.
	baseOpacity: 0.75, // 0–1. Visibility of the whole heading ahead of the bloom. Set to 0 for mask only.
	origin: "10% 50%", // CSS position, e.g. "left top" or "50% 50%".
	shape: "circle", // Use "ellipse" to follow the heading proportions or "circle" to expand evenly.
	featherPct: 40, // Width of the fade from sharp text to transparent, as % of the mask radius.
	blurPx: 0,
	blurOpacity: 0.1, // 0–1. Set to 0 for a feathered fade alone.
	// Blurred band around the moving edge. Keep the peak between its trailing and leading stops.
	blurTrailPct: 23, // Fade out this far behind the edge.
	blurPeakPct: 7, // Blurred text is most visible this far behind the edge.
	blurLeadPct: 10, // Fade in this far ahead of the edge.
};

export const rise = {
	distancePx: 20,
	duration: 0.45,
	ease: "power2.out",
};

const marker = '[data-anim-reveal]:not([data-anim-reveal="off" i])';
const triggerMarker = '[data-anim-reveal-trigger]:not([data-anim-reveal-trigger="off" i])';
const groupMarker = "[data-anim-reveal-group]";
const itemMarker = "[data-anim-reveal-item]";
const textBlocks = "h1,h2,h3,h4,h5,h6,blockquote";
const installed = new WeakSet();
const gradient = `radial-gradient(${bloom.shape} farthest-corner at ${bloom.origin}, `;
const edge = "var(--wr-bloom-edge)";
const sharpMask = gradient + `black calc(${edge} - ${bloom.featherPct}%), transparent ${edge})`;
const itemMask =
	gradient +
	`black calc(${edge} - ${bloom.featherPct}%), rgba(0,0,0,var(--wr-bloom-base,0)) ${edge})`;
const softMask =
	gradient +
	`transparent calc(${edge} - ${bloom.blurTrailPct}%), ` +
	`black calc(${edge} - ${bloom.blurPeakPct}%), transparent calc(${edge} + ${bloom.blurLeadPct}%))`;
// Start fully hidden and carry even the widest feather past the far corner before cleanup.
const startRadius = `${-bloom.blurLeadPct}%`;
const endRadius = `${100 + Math.max(bloom.featherPct, bloom.blurTrailPct) + 2}%`;

function seconds(value, fallback) {
	const n = Number(value?.trim() || NaN);
	return Number.isFinite(n) && n >= 0 ? n : fallback;
}

// Read the schedule before inserting decorative copies. Walk the containing tree even for a
// subtree init so a CMS card keeps its position among its siblings.
function planReveals(root) {
	const tree = root.getRootNode();
	const selector = `${marker},${itemMarker}`;
	const nodes = [...tree.querySelectorAll(selector)];
	if (tree.matches?.(selector)) nodes.unshift(tree);

	const groupSizes = new Map();
	const cards = new Map();
	const plan = [];
	for (const node of nodes) {
		if (node.closest("[inert]")) continue;
		const section = node.closest(triggerMarker);
		const parentCard = cards.get(node.parentElement?.closest(itemMarker));
		let card = parentCard?.section === section ? parentCard : null;
		let wholeItem = false;
		if (node.matches(itemMarker)) {
			const group = node.parentElement?.closest(groupMarker);
			if (
				group &&
				group.dataset.animRevealGroup.toLowerCase() !== "off" &&
				group.closest(triggerMarker) === section
			) {
				const index = groupSizes.get(group) ?? 0;
				groupSizes.set(group, index + 1);
				const stagger = seconds(
					group.dataset.animRevealStagger,
					seconds(group.dataset.animRevealGroup, bloom.stagger),
				);
				card = {
					section,
					trigger: section ?? card?.trigger ?? group,
					start:
						(card?.start ?? bloom.delay) +
						seconds(group.dataset.animRevealDelay, bloom.groupDelay) +
						index * stagger,
					step: seconds(node.dataset.animRevealItem, bloom.itemStagger),
					count: 0,
				};
				cards.set(node, card);
				// An item with no marked contents uses the existing whole-card reveal.
				wholeItem = !node.hasAttribute("data-anim-reveal") && !node.querySelector(marker);
			}
		}

		if (!wholeItem && !node.matches(marker)) continue;
		const delay = card ? card.start + card.step * card.count++ : bloom.delay;
		if (root.contains(node) && !installed.has(node)) {
			plan.push({ target: node, trigger: card?.trigger ?? section ?? node, delay });
		}
	}
	return plan;
}

function addTextLayers(heading) {
	const doc = heading.ownerDocument;
	const sharp = doc.createElement("span");
	sharp.style.display = "block";
	sharp.style.position = "relative";
	sharp.style.maskImage = sharpMask;
	sharp.append(...heading.childNodes);
	const soft = sharp.cloneNode(true);
	soft.setAttribute("aria-hidden", "true");
	soft.inert = true;
	soft.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
	soft.style.cssText =
		"position:absolute;inset:0;padding:inherit;pointer-events:none;user-select:none";
	const base = bloom.baseOpacity > 0 ? soft.cloneNode(true) : null;
	if (base) {
		base.style.opacity = "0";
		heading.append(base);
	}
	soft.style.filter = `blur(${bloom.blurPx}px)`;
	soft.style.opacity = bloom.blurOpacity;
	soft.style.maskImage = softMask;
	heading.append(sharp, soft);
	if (doc.defaultView.getComputedStyle(heading).position === "static")
		gsap.set(heading, { position: "relative" });

	return {
		base,
		restore() {
			const focused = doc.activeElement;
			const restoreFocus = sharp.contains(focused);
			sharp.replaceWith(...sharp.childNodes);
			base?.remove();
			soft.remove();
			if (restoreFocus && doc.activeElement !== focused) focused.focus({ preventScroll: true });
		},
	};
}

function addFade(target, timeline, ease, delay) {
	// Only simple text needs decorative blur layers. Other content stays on its original nodes.
	const isText =
		target.matches(`${textBlocks},p`) &&
		!target.querySelector(
			`${marker},${itemMarker},img,picture,video,canvas,svg,iframe,button,input,select,textarea`,
		);
	const layers = isText ? addTextLayers(target) : null;
	if (!layers) gsap.set(target, { maskImage: itemMask, "--wr-bloom-base": 0 });
	timeline.fromTo(
		target,
		{ "--wr-bloom-edge": startRadius },
		{ "--wr-bloom-edge": endRadius, duration: bloom.bloomDuration, ease, immediateRender: true },
		delay,
	);
	if (bloom.baseOpacity > 0) {
		timeline.to(
			layers?.base ?? target,
			{
				[layers ? "opacity" : "--wr-bloom-base"]: bloom.baseOpacity,
				duration: bloom.fadeDuration,
				ease: "power1.out",
			},
			delay,
		);
	}

	return layers;
}

function addRise(target, timeline, delay) {
	const style = target.ownerDocument.defaultView.getComputedStyle(target);
	// Filter opacity multiplies the element's authored opacity, even under the site-head loading rule.
	const filter = style.filter && style.filter !== "none" ? style.filter + " " : "";
	const from = { filter: filter + "opacity(0)" };
	const to = {
		filter: filter + "opacity(1)",
		duration: rise.duration,
		ease: rise.ease,
		immediateRender: true,
	};
	if (style.display === "inline" && style.position === "static") {
		// Relative positioning moves a wrapping inline without changing its line breaks.
		gsap.set(target, { position: "relative" });
		from.top = rise.distancePx;
		to.top = 0;
	} else {
		const y = parseFloat(gsap.getProperty(target, "y")) || 0;
		from.y = y + rise.distancePx;
		to.y = y;
	}
	timeline.fromTo(target, from, to, delay);
}

function revealTarget(target, motion, ease, { trigger, delay }) {
	const view = target.ownerDocument.defaultView;
	if (target.matches(":focus-within")) return;
	const isUp = target.dataset.animReveal?.trim().toLowerCase() === "up";
	if (!isUp && !view.CSS?.supports("mask-image", "radial-gradient(black, transparent)")) return;
	const finish = () => motion.revert();
	target.addEventListener("focusin", finish);
	const reveal = gsap.timeline({
		scrollTrigger: {
			trigger,
			once: true,
			start: () =>
				Math.min(
					trigger.getBoundingClientRect().top +
						view.scrollY -
						(view.innerHeight * bloom.triggerAtPct) / 100,
					ScrollTrigger.maxScroll(view),
				) - 1,
		},
		onComplete: finish,
	});
	let layers;
	if (isUp) addRise(target, reveal, delay);
	else layers = addFade(target, reveal, ease, delay);

	return () => {
		target.removeEventListener("focusin", finish);
		layers?.restore();
	};
}

export async function initTextReveal(root = document) {
	const doc = root.ownerDocument ?? root;
	const view = doc.defaultView;
	const html = doc.documentElement;
	if (!view?.matchMedia || html.classList.contains("wf-design-mode")) return;
	if (new URLSearchParams(view.location.search).get("animations") !== "1") return;
	if (
		!root.closest?.(marker) &&
		!root.matches?.(itemMarker) &&
		!root.querySelector(`${marker},${itemMarker}`)
	)
		return;
	if (view.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

	if (doc.fonts) {
		html.getBoundingClientRect();
		await doc.fonts.ready;
	}
	const recovered =
		html.classList.contains("wellridge-ready") && !html.hasAttribute("data-modules-ready");
	gsap.registerPlugin(ScrollTrigger, CustomEase);
	const ease = Array.isArray(bloom.ease) ? CustomEase.create("", bloom.ease.join(",")) : bloom.ease;
	for (const timing of planReveals(root)) {
		const { target } = timing;
		installed.add(target);
		if (recovered && target.getBoundingClientRect().top < view.innerHeight) continue;
		const motion = gsap.matchMedia();
		motion.add("(prefers-reduced-motion: no-preference)", () =>
			revealTarget(target, motion, ease, timing),
		);
	}
}
