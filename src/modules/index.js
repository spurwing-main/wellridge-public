import { initAccordions } from "./accordions.js";
import { initFooterReveal } from "./footer-reveal.js";
import { initHomeHero } from "./home-hero.js";
import { initNavScroll } from "./nav-scroll.js";
import { initTextReveal } from "./text-reveal.js";

export const modules = [
  { name: "homeHero", init: initHomeHero },
  { name: "navScroll", init: initNavScroll },
  { name: "accordions", init: initAccordions },
  { name: "footerReveal", init: initFooterReveal },
  { name: "textReveal", init: initTextReveal },
];
