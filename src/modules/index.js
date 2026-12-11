import { initAccordions } from "./accordions.js";
import { initFooterReveal } from "./footer-reveal.js";
import { initHomeHero } from "./home-hero.js";
import { initImageCarousels } from "./image-carousel.js";
import { initNavScroll } from "./nav-scroll.js";
import { initResourceContents } from "./resource-contents.js";
import { initResourceShare } from "./resource-share.js";
import { initSchedulingWidgets } from "./scheduling-widget.js";
import { initServicesComparison } from "./services-comparison.js";
import { initTabbedCards } from "./tabbed-cards.js";
import { initTextReveal } from "./text-reveal.js";

export const modules = [
  { name: "homeHero", init: initHomeHero },
  { name: "imageCarousels", init: initImageCarousels },
  { name: "navScroll", init: initNavScroll },
  { name: "resourceContents", init: initResourceContents },
  { name: "resourceShare", init: initResourceShare },
  { name: "schedulingWidgets", init: initSchedulingWidgets },
  { name: "accordions", init: initAccordions },
  { name: "footerReveal", init: initFooterReveal },
  { name: "servicesComparison", init: initServicesComparison },
  { name: "tabbedCards", init: initTabbedCards },
  { name: "textReveal", init: initTextReveal },
];
