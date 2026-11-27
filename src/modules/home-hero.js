const audienceParam = "audience";
const legacyAudienceKeys = new Map([
  ["grow-in-japan", "in"],
  ["go-global-from-japan", "out"],
]);

function audienceKey(value) {
  return legacyAudienceKeys.get(value) ?? value;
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

function chooseOnEntry(tabs, document, address) {
  const carried = audienceKey(address.searchParams.get(audienceParam));
  const language = document.documentElement.lang.toLowerCase().split("-")[0];
  const preferred = language === "ja" ? "out" : "in";
  return tabs.find(tab => audienceKey(tab.dataset.heroTab) === carried)
    ?? tabs.find(tab => audienceKey(tab.dataset.heroTab) === preferred)
    ?? tabs[0];
}

function updateLocaleLinks(document, address, audience) {
  for (const link of document.querySelectorAll("a[data-home-hero-locale][href]")) {
    const href = link.getAttribute("href");
    if (!href || href.startsWith("#")) continue;

    const destination = new URL(href, address);
    if (destination.origin !== address.origin) continue;
    destination.searchParams.set(audienceParam, audience);
    link.setAttribute("href", destination.pathname + destination.search + destination.hash);
  }
}

function fitResultCards(panel, view) {
  const media = panel.querySelector("[data-hero-media]");
  if (!media) return;

  const list = media.querySelector(".hero-home_results");
  const cards = [...media.querySelectorAll("[data-hero-result]")];
  const setFlow = flow => {
    list?.classList.toggle("hero-home_results-flow", flow);
    for (const card of cards) card.classList.toggle("hero-home_result-flow", flow);
  };
  setFlow(false);
  const stage = media.getBoundingClientRect();
  if (cards.length !== 2 || !stage.width || !view.matchMedia?.("(min-width: 992px)").matches) return;

  const [upper, lower] = cards.map(card => card.getBoundingClientRect());
  const gap = parseFloat(view.getComputedStyle(media).fontSize) / 2 || 8;
  const fits = [upper, lower].every(card => (
    card.left >= stage.left - 1 && card.right <= stage.right + 1 && card.top >= stage.top - 1
      && card.bottom <= stage.bottom + 1
  )) && upper.bottom + gap <= lower.top;
  setFlow(!fits);
}

function initHero(hero) {
  if (hero.hasAttribute("data-home-hero-ready")) return;

  const document = hero.ownerDocument;
  const view = document.defaultView;
  const address = new URL(view.location.href);
  const heading = hero.querySelector("[data-hero-heading]");
  const tablist = hero.querySelector('[role="tablist"]');
  const tabs = [...(tablist?.querySelectorAll("button[data-hero-tab]") ?? [])];
  const panels = new Map([...hero.querySelectorAll("[data-hero-panel]")].map(panel => [panel.id, panel]));
  const panelFor = tab => panels.get(tab.getAttribute("aria-controls"));
  if (!heading || tabs.length !== 2 || tabs.some(tab => !panelFor(tab)?.dataset.heroTitle)) return;

  let selected;
  let animations = [];

  function select(tab, animate = false) {
    if (tab === selected) return;
    selected = tab;
    const activePanel = panelFor(tab);
    for (const option of tabs) {
      const active = option === tab;
      option.setAttribute("aria-selected", String(active));
      option.tabIndex = active ? 0 : -1;
      option.classList.toggle("hero-home_tab-selected", active);
      const panel = panelFor(option);
      panel.hidden = !active;
      panel.toggleAttribute("data-hero-inactive", !active);
      panel.classList.toggle("hero-home_hidden", !active);
    }
    heading.textContent = activePanel.dataset.heroTitle;
    loadAudiencePhoto(activePanel);
    fitResultCards(activePanel, view);
    updateLocaleLinks(document, address, audienceKey(tab.dataset.heroTab));

    for (const animation of animations) animation.cancel();
    animations = [];
    if (animate && !view.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      animations = [heading, activePanel].flatMap(element => element.animate
        ? [element.animate([{ opacity: 0.86 }, { opacity: 1 }], { duration: 150, easing: "ease-out" })]
        : []);
    }
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => select(tab, true));
    tab.addEventListener("keydown", event => {
      const indexByKey = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (event.key in indexByKey) {
        event.preventDefault();
        tabs[indexByKey[event.key]].focus();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select(tab, true);
      }
    });
  }

  const refit = () => fitResultCards(panelFor(selected), view);
  select(chooseOnEntry(tabs, document, address));
  view.addEventListener("resize", refit);
  document.fonts?.ready.then(refit);
  hero.addEventListener("click", event => {
    if (event.target.closest?.('[data-hero-actions] a[href="#"]')) event.preventDefault();
  });
  hero.setAttribute("data-home-hero-ready", "");
}

export function initHomeHero(root = document) {
  const documentRoot = root.ownerDocument ?? root;
  if (documentRoot.documentElement.classList.contains("wf-design-mode")) return;
  for (const hero of root.querySelectorAll("[data-home-hero]")) initHero(hero);
}
