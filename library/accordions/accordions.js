const DURATION = 0.4;
const EASE = "power2.inOut";

const selectors = {
	component: '[data-accordion="component"]',
	item: '[data-accordion="item"]',
	trigger: '[data-accordion="trigger"]',
	content: '[data-accordion="content"]',
};

let generatedId = 0;

function ownedBy(parent, selector, ownerSelector) {
	return [...parent.querySelectorAll(selector)].filter(
		(element) => element.closest(ownerSelector) === parent,
	);
}

function contentId(content) {
	if (content.id) return content.id;

	let id;
	do {
		generatedId += 1;
		id = `accordion-content-${generatedId}`;
	} while (content.ownerDocument.getElementById(id));

	content.id = id;
	return id;
}

function setState(gsap, record, isOpen, animate = true) {
	if (record.isOpen === isOpen) return;
	record.isOpen = isOpen;

	record.item.classList.toggle("is-open", isOpen);
	record.trigger.setAttribute("aria-expanded", String(isOpen));
	record.content.toggleAttribute("inert", !isOpen);
	gsap.killTweensOf(record.content);

	if (!animate) {
		gsap.set(record.content, isOpen ? { clearProps: "height,overflow" } : { height: 0, overflow: "hidden" });
		return;
	}

	gsap.to(record.content, {
		height: isOpen ? "auto" : 0,
		overflow: "hidden",
		duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : DURATION,
		ease: EASE,
		onComplete: () => {
			if (record.isOpen) gsap.set(record.content, { clearProps: "height,overflow" });
		},
	});
}

function initComponent(gsap, component) {
	const closeOthers = component.getAttribute("data-accordion-close-others") !== "false";
	const firstOpen = component.getAttribute("data-accordion-first-open") === "true";
	const records = [];

	ownedBy(component, selectors.item, selectors.component).forEach((item, index) => {
		const trigger = ownedBy(item, selectors.trigger, selectors.item)[0];
		const content = ownedBy(item, selectors.content, selectors.item)[0];

		if (trigger?.tagName !== "BUTTON" || !content) {
			console.warn(
				'[accordions] Skipped a data-accordion="item" because it needs a button trigger and content element.',
			);
			return;
		}

		const record = { item, trigger, content, isOpen: null };
		records.push(record);
		trigger.setAttribute("aria-controls", contentId(content));
		setState(gsap, record, firstOpen && index === 0, false);

		trigger.addEventListener("click", () => {
			if (!record.isOpen && closeOthers) {
				records.forEach((other) => other !== record && setState(gsap, other, false));
			}
			setState(gsap, record, !record.isOpen);
		});
	});
}

export function initAccordions(root = document, gsap = globalThis.gsap) {
	if (!gsap) {
		console.warn("[accordions] GSAP was not found. Load GSAP before initializing accordions.");
		return;
	}

	root.querySelectorAll(selectors.component).forEach((component) => initComponent(gsap, component));
}
