export function initFooterYear(root = document) {
  const year = String(new Date().getFullYear());
  for (const el of root.querySelectorAll("[data-year]")) el.textContent = year;
}
