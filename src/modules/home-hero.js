const audienceParam = "audience";
const localeLinks = "a[data-home-hero-locale][href], .w-locales-list a[href]";

function supportedLanguage(tag) {
	return /^(en|ja)(?:-|$)/i.exec(tag ?? "")?.[1].toLowerCase();
}

function routeLanguage(url) {
	return supportedLanguage(url.pathname.split("/")[1]);
}

function localeDestination(link, address) {
	const href = link.getAttribute("href")?.trim();
	if (!href || href.startsWith("#")) return null;
	try {
		const destination = new URL(href, address);
		return destination.origin === address.origin ? destination : null;
	} catch {
		return null;
	}
}

function loadAudiencePhoto(panel) {
	const picture = panel.querySelector("[data-hero-picture][data-hero-src]");
	if (!picture || picture.querySelector("img")) return;

	const { heroSrc, heroMobileSrc, heroAlt } = picture.dataset;
	if (heroMobileSrc) {
		const source = picture.ownerDocument.createElement("source");
		source.media = "(max-width: 991px)";
		source.srcset = heroMobileSrc;
		picture.append(source);
	}

	const photo = picture.ownerDocument.createElement("img");
	photo.className = "hero-home_photo";
	photo.alt = heroAlt || "";
	photo.decoding = "async";
	picture.append(photo);
	photo.src = heroSrc;
}

function chooseOnEntry(document, address) {
	const carried = address.searchParams.get(audienceParam);
	if (carried === "in" || carried === "out") return carried;

	// A bare English Home is also served to Japanese browsers before localisation.
	// A locale route or an actual Japanese alternative makes the site choice explicit.
	const pageLanguage = supportedLanguage(document.documentElement.lang);
	const hasJapaneseAlternative =
		document.querySelector('link[rel~="alternate"][hreflang|="ja" i][href]') ||
		[...document.querySelectorAll(localeLinks)].some((link) => {
			const url = localeDestination(link, address);
			return url && (supportedLanguage(link.hreflang) ?? routeLanguage(url)) === "ja";
		});
	const siteLanguage =
		routeLanguage(address) ??
		(pageLanguage === "ja" || hasJapaneseAlternative ? pageLanguage : undefined);
	const browser = document.defaultView.navigator;
	const language =
		siteLanguage ??
		[...(browser.languages ?? []), browser.language].map(supportedLanguage).find(Boolean);
	return language === "ja" ? "out" : "in";
}

function updateLocaleLinks(document, address, audience) {
	for (const link of document.querySelectorAll(localeLinks)) {
		const destination = localeDestination(link, address);
		if (!destination) continue;
		destination.searchParams.set(audienceParam, audience);
		link.setAttribute("href", destination.pathname + destination.search + destination.hash);
	}
}

// Older CSS engines can't read numeric attributes in layout properties.
// Mirror the saved controls without measuring or moving any grid children.
function applyPlacementFallback(hero, view) {
	if (view.CSS?.supports("width", "calc(attr(data-x type(<number>), 0) * 1px)")) return;
	for (const [attribute, property, unit] of [
		["data-hero-picture-offset", "--offset-l", "cqw"],
		["data-upper-y", "--upper-y", ""],
		["data-lower-y", "--lower-y", ""],
		["data-x", "--result-x", "cqw"],
	]) {
		for (const node of hero.querySelectorAll(`[${attribute}]`)) {
			const value = node.getAttribute(attribute).trim();
			if (value && Number.isFinite(Number(value)))
				node.style.setProperty(property, Number(value) + unit);
		}
	}
}

// Only the active bound heading is mounted. Keep its children and listeners intact.
// The marker restores it to its authored position, including any text-reveal markup.
function panelHeadline(node) {
	const document = node.ownerDocument;
	const marker = document.createComment("Hero headline");
	let heading = node;
	if (node.localName !== "h1") {
		heading = document.createElement("h1");
		for (const { name, value } of node.attributes) heading.setAttribute(name, value);
		heading.append(...node.childNodes);
		node.replaceWith(heading);
	}
	return (active) => {
		if (active && marker.parentNode) marker.replaceWith(heading);
		if (!active && heading.parentNode) heading.replaceWith(marker);
	};
}

function setPanelVisible(panel, visible) {
	panel.hidden = !visible;
	panel.toggleAttribute("data-hero-inactive", !visible);
	panel.classList.toggle("hero-home_hidden", !visible);
}

// Keep the exit in its original grid cell without letting it occupy a second
// row on mobile. These keyframe styles disappear when the animation is cancelled.
function exitBox(element) {
	const { width, height } = element.getBoundingClientRect();
	return {
		position: "absolute",
		gridArea: "auto",
		boxSizing: "border-box",
		margin: "0",
		inset: "auto",
		left: element.offsetLeft + "px",
		top: element.offsetTop + "px",
		width: width + "px",
		height: height + "px",
	};
}

// Show the outgoing title for the duration of the fade while its real H1 is
// unmounted (or updated in place on older pages with a shared heading).
function exitHeadline(heading) {
	const visual = heading.ownerDocument.createElement("div");
	const style = heading.ownerDocument.defaultView.getComputedStyle(heading);
	visual.className = heading.className;
	visual.style.cssText = heading.style.cssText;
	visual.style.font = style.font;
	visual.style.margin = style.margin;
	visual.setAttribute("aria-hidden", "true");
	visual.inert = true;
	visual.append(...heading.childNodes);
	heading.before(visual);
	return visual;
}

function initHero(hero) {
	if (hero.hasAttribute("data-home-hero-ready")) return;

	const document = hero.ownerDocument;
	const view = document.defaultView;
	const address = new URL(view.location.href);
	const tablist = hero.querySelector('[role="tablist"]');
	const tabs = [...(tablist?.querySelectorAll("button[data-hero-tab]") ?? [])];
	const panels = [...hero.querySelectorAll("[data-hero-panel]")];
	if (tabs.length !== 2 || panels.length !== 2) return;

	const firstHeading = hero.querySelector("[data-hero-heading]");
	if (!firstHeading) return;
	const sharedHeading = firstHeading.closest("[data-hero-panel]") ? null : firstHeading;

	// Both instances share a component definition and its default ID. The single
	// slot is ordered inbound, outbound. Older pages with a shared H1 use control IDs.
	const keys = ["in", "out"];
	const entries = keys.map((key, index) => {
		const tab = tabs.find((tab) => tab.dataset.heroTab === key);
		const panel = sharedHeading
			? panels.find((element) => element.id === tab?.getAttribute("aria-controls"))
			: panels[index];
		return { key, tab, panel, heading: panel?.querySelector("[data-hero-heading]") };
	});
	if (entries.some(({ tab }) => !tab?.id || !tab.getAttribute("aria-controls"))) return;
	if (
		entries.some(({ heading, panel }) => !(heading || (sharedHeading && panel?.dataset.heroTitle)))
	)
		return;
	for (const entry of entries) {
		const { key, tab, panel, heading } = entry;
		panel.id = tab.getAttribute("aria-controls");
		panel.dataset.heroPanel = key;
		panel.setAttribute("aria-labelledby", tab.id);
		if (heading) {
			heading.id ||= `${panel.id}-heading`;
			entry.showHeading = panelHeadline(heading);
		}
	}

	const reducedMotion = view.matchMedia?.("(prefers-reduced-motion: reduce)");
	let selected;
	let finishFade;

	function fadeTargets(panel) {
		if (!sharedHeading) return [...panel.children];
		const boxes = view.getComputedStyle(panel).display === "contents" ? [...panel.children] : [panel];
		return [sharedHeading, ...boxes];
	}

	function setTabStop(tab) {
		for (const option of tabs) option.tabIndex = option === tab ? 0 : -1;
	}

	function select(tab, animate = false) {
		setTabStop(tab);
		if (tab === selected?.tab) return;
		const previous = selected;
		selected = entries.find((entry) => entry.tab === tab);
		const activePanel = selected.panel;
		const crossfade =
			previous && animate && !reducedMotion?.matches && typeof activePanel.animate === "function";
		const outgoing = crossfade ? fadeTargets(previous.panel) : [];
		// A quick reversal starts at the opacity already on screen.
		const from = finishFade && outgoing.length ? Number(view.getComputedStyle(outgoing[0]).opacity) : 1;
		finishFade?.();
		const boxes = outgoing.map(exitBox);
		const heading = sharedHeading ?? previous?.panel.querySelector("[data-hero-heading]");
		const visual = crossfade ? exitHeadline(heading) : null;
		if (visual && sharedHeading) outgoing[0] = visual;
		if (previous?.panel.contains(document.activeElement)) tab.focus({ preventScroll: true });
		for (const { tab: option, panel, showHeading } of entries) {
			const active = option === tab;
			option.setAttribute("aria-selected", String(active));
			option.classList.toggle("hero-home_tab-selected", active);
			showHeading?.(active);
			panel.inert = !active;
			panel.setAttribute("aria-hidden", String(!active));
			setPanelVisible(panel, active || (crossfade && panel === previous.panel));
		}
		if (sharedHeading) sharedHeading.textContent = activePanel.dataset.heroTitle;
		else hero.setAttribute("aria-labelledby", activePanel.querySelector("[data-hero-heading]").id);
		loadAudiencePhoto(activePanel);
		updateLocaleLinks(document, address, tab.dataset.heroTab);

		if (!crossfade) return;
		const animations = [];
		function finish() {
			if (finishFade !== finish) return;
			finishFade = undefined;
			reducedMotion?.removeEventListener?.("change", finish);
			setPanelVisible(previous.panel, false);
			if (!sharedHeading) heading.append(...visual.childNodes);
			visual.remove();
			for (const animation of animations) animation.cancel();
		}
		finishFade = finish;
		const timing = { duration: 240, easing: "ease-out", fill: "both" };
		try {
			for (const [i, element] of outgoing.entries()) {
				const box = boxes[i];
				animations.push(element.animate([{ ...box, opacity: from }, { ...box, opacity: 0 }], timing));
			}
			for (const element of fadeTargets(activePanel)) {
				animations.push(element.animate([{ opacity: 1 - from }, { opacity: 1 }], timing));
			}
			reducedMotion?.addEventListener?.("change", finish);
			animations[0].onfinish = finish;
			animations[0].oncancel = finish;
		} catch {
			finish();
		}
	}

	for (const [index, tab] of tabs.entries()) {
		tab.addEventListener("click", () => select(tab, true));
		tab.addEventListener("keydown", (event) => {
			const indexByKey = {
				ArrowLeft: (index + tabs.length - 1) % tabs.length,
				ArrowRight: (index + 1) % tabs.length,
				Home: 0,
				End: tabs.length - 1,
			};
			if (event.key in indexByKey) {
				event.preventDefault();
				const next = tabs[indexByKey[event.key]];
				setTabStop(next);
				next.focus();
			} else if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				select(tab, true);
			}
		});
	}

	tablist.addEventListener("focusout", (event) => {
		if (!tablist.contains(event.relatedTarget)) setTabStop(selected.tab);
	});
	applyPlacementFallback(hero, view);
	const initialAudience = chooseOnEntry(document, address);
	select(tabs.find((tab) => tab.dataset.heroTab === initialAudience));
	hero.addEventListener("click", (event) => {
		if (event.target.closest?.('[data-hero-actions] a[href="#"]')) event.preventDefault();
	});
	hero.setAttribute("data-home-hero-ready", "");
}

export function initHomeHero(root = document) {
	const documentRoot = root.ownerDocument ?? root;
	if (documentRoot.documentElement.classList.contains("wf-design-mode")) return;
	for (const hero of root.querySelectorAll("[data-home-hero]")) initHero(hero);
}
