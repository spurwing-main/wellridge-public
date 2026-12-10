import { bootModules } from "./boot.js";
import { loadLocalStylesheet } from "./local-stylesheet.js";
import { modules } from "./modules/index.js";

const namespace = document.documentElement.dataset.projectNamespace;
const project = window[namespace];
project.modules = Object.fromEntries(modules.map((module) => [module.name, module.init]));

async function start() {
  // A failed Local request can run the CDN bundle with Local still selected.
  if (project.boot.environment === "local" && import.meta.url === project.boot.localUrl) {
    await loadLocalStylesheet(project.boot);
  }
  await bootModules(modules);
  project.boot.ready();
  console.log(`[${namespace}] JS ready`, {
    modules: Object.keys(project.modules),
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
