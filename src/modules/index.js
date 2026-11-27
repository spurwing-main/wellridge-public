import { initAccordions } from "./accordions.js";
import { initHomeHero } from "./home-hero.js";

export const modules = [
  { name: "homeHero", init: initHomeHero },
  { name: "accordions", init: initAccordions },
];
