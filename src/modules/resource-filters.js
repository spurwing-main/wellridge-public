const installed = new WeakSet();

function selectResourceType(event) {
  const shortcut = event.target.closest("a[data-resource-type]");
  if (!shortcut || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const listing = shortcut.ownerDocument.getElementById(shortcut.hash.slice(1));
  const radios = listing?.querySelectorAll('[fs-list-element="filters"] input[type="radio"][fs-list-field="type"]');
  const radio = Array.from(radios ?? []).find(input => input.value === shortcut.dataset.resourceType);
  if (!radio || radio.disabled) return;

  // Use the native click so Finsweet updates its results, count and pagination.
  event.preventDefault();
  event.stopPropagation();
  if (!radio.checked) radio.click();
  radio.focus({ preventScroll: true });
  listing.scrollIntoView({ block: "start", behavior: "instant" });
}

export function initResourceFilters(root = document) {
  // The bundle may start after DOMContentLoaded. Preserve any restored selection.
  for (const form of root.querySelectorAll(".resources-list_filters")) {
    if (form.querySelector('input[name="filters-type"]:checked')) continue;
    const all = form.querySelector('input[name="filters-type"][value=""]');
    if (all) all.defaultChecked = true;
  }

  for (const hero of root.querySelectorAll(".resources-hero")) {
    if (installed.has(hero)) continue;
    hero.addEventListener("click", selectResourceType);
    installed.add(hero);
  }
}
