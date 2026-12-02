import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export const bloom = {
	bloomDuration: 0.8, // Seconds for the mask to travel across the heading.
	fadeDuration: 0.8, // Seconds for the whole heading to reach baseOpacity.
	delay: 0, // Seconds after the scroll trigger.
	groupDelay: 0.12, // Seconds from the section reveal to the first item in a group.
	stagger: 0.12, // Seconds between consecutive group items.
	ease: [0.32, 0.16, 0.72, 1], // Cubic Bézier [x1, y1, x2, y2] or a GSAP name such as "power1.in".
	triggerAtPct: 85, // Distance from the top of the viewport.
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

const marker = "[data-text-reveal]";
const triggerMarker = "[data-text-reveal-trigger]";
const groupMarker = "[data-text-reveal-group]";
const itemMarker = "[data-text-reveal-item]";
const textBlocks = "h1,h2,h3,h4,h5,h6,blockquote";
const installed = new WeakSet();
const gradient = `radial-gradient(${bloom.shape} farthest-corner at ${bloom.origin}, `;
const edge = "var(--wr-bloom-edge)";
const sharpMask = gradient + `black calc(${edge} - ${bloom.featherPct}%), transparent ${edge})`;
const itemMask = gradient + `black calc(${edge} - ${bloom.featherPct}%), rgba(0,0,0,var(--wr-bloom-base,0)) ${edge})`;
const softMask =
	gradient +
	`transparent calc(${edge} - ${bloom.blurTrailPct}%), ` +
	`black calc(${edge} - ${bloom.blurPeakPct}%), transparent calc(${edge} + ${bloom.blurLeadPct}%))`;
// Start fully hidden and carry even the widest feather past the far corner before cleanup.
const startRadius = `${-bloom.blurLeadPct}%`;
const endRadius = `${100 + Math.max(bloom.featherPct, bloom.blurTrailPct) + 2}%`;

function seconds(value, fallback) {
	const n = Number(value);
	return value?.trim() && Number.isFinite(n) && n >= 0 ? n : fallback;
}

function timingFor(target, groups) {
	const section = target.closest(triggerMarker);
	let trigger = section ?? target;
	let delay = bloom.delay;
	let item = target.closest(itemMarker);
	while (item) {
		const group = item.parentElement?.closest(groupMarker);
		if (!group || group.closest(triggerMarker) !== section) break;
		if (!groups.has(group)) {
			const members = [...group.querySelectorAll(itemMarker)].filter(member =>
				member.parentElement.closest(groupMarker) === group && member.closest(triggerMarker) === section
			);
			groups.set(group, new Map(members.map((member, index) => [member, index])));
		}
		const index = groups.get(group).get(item);
		if (index === undefined) break;
		delay += seconds(group.dataset.textRevealDelay, bloom.groupDelay)
			+ index * seconds(group.dataset.textRevealGroup, bloom.stagger);
		if (!section) trigger = group;
		item = group.closest(itemMarker);
	}
	return { trigger, delay };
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

function revealTarget(target, motion, ease, { trigger, delay }) {
	const view = target.ownerDocument.defaultView;
	const isText = target.matches(textBlocks);
	if (target.matches(":focus-within") || (isText && !target.textContent.trim())) return;
	const layers = isText ? addTextLayers(target) : null;
	if (!isText) {
		// Mask the card itself so its links, media and Webflow interactions retain their original nodes.
		gsap.set(target, { maskImage: itemMask, "--wr-bloom-base": 0 });
	}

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
	reveal.fromTo(
		target,
		{ "--wr-bloom-edge": startRadius },
		{ "--wr-bloom-edge": endRadius, duration: bloom.bloomDuration, ease, immediateRender: true },
		delay,
	);
	if (bloom.baseOpacity > 0) {
		reveal.to(
			layers?.base ?? target,
			{
				[isText ? "opacity" : "--wr-bloom-base"]: bloom.baseOpacity,
				duration: bloom.fadeDuration,
				ease: "power1.out",
			},
			delay,
		);
	}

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
	if (!root.closest?.(marker) && !root.matches?.(itemMarker) && !root.querySelector(`${marker},${itemMarker}`)) return;
	if (!view.CSS?.supports("mask-image", "radial-gradient(black, transparent)")) return;
	if (view.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

	if (doc.fonts) {
		html.getBoundingClientRect();
		await doc.fonts.ready;
	}
	const recovered =
		html.classList.contains("wellridge-ready") && !html.hasAttribute("data-modules-ready");
	const candidates = `${textBlocks},${itemMarker}`;
	const groups = new Map();
	const targets = [...root.querySelectorAll(candidates)];
	if (root.matches?.(candidates)) targets.unshift(root);
	gsap.registerPlugin(ScrollTrigger, CustomEase);
	const ease = Array.isArray(bloom.ease) ? CustomEase.create("", bloom.ease.join(",")) : bloom.ease;
	for (const target of targets) {
		const groupedItem = target.matches(itemMarker) && target.parentElement?.closest(groupMarker);
		if (!groupedItem && !target.closest(marker)) continue;
		if (installed.has(target) || target.closest("[inert]")) continue;
		installed.add(target);
		if (recovered && target.getBoundingClientRect().top < view.innerHeight) continue;
		const timing = timingFor(target, groups);
		const motion = gsap.matchMedia();
		motion.add("(prefers-reduced-motion: no-preference)", () =>
			revealTarget(target, motion, ease, timing),
		);
	}
}
