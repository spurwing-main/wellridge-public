const confirmations = new WeakMap();

function showConfirmation(status) {
  const previous = confirmations.get(status);
  const startOpacity = previous ? getComputedStyle(status).opacity : 0;
  previous?.cancel();
  status.dataset.copied = "";
  status.textContent = "Copied";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frames = reducedMotion
    ? [{ opacity: 1 }, { opacity: 1 }]
    : [
        { opacity: startOpacity },
        { opacity: 1, offset: 0.08 },
        { opacity: 1, offset: 0.92 },
        { opacity: 0 },
      ];
  const confirmation = status.animate(frames, 2000);
  confirmations.set(status, confirmation);
  confirmation.onfinish = () => {
    if (confirmations.get(status) !== confirmation) return;
    status.textContent = "";
    delete status.dataset.copied;
    confirmations.delete(status);
  };
}

async function copyResourceLink(event) {
  const button = event.currentTarget;
  if (button.hasAttribute("aria-busy")) return;

  const status = button.parentElement.querySelector('[role="status"]');
  const url = new URL(button.ownerDocument.location.href);
  url.search = "";
  url.hash = "";

  button.setAttribute("aria-busy", "true");
  try {
    await navigator.clipboard.writeText(url.href);
  } catch {
    confirmations.get(status)?.cancel();
    confirmations.delete(status);
    delete status.dataset.copied;
    status.textContent = "Copy this link: " + url.href;
    return;
  } finally {
    button.removeAttribute("aria-busy");
  }

  showConfirmation(status);
}

export function initResourceShare(root = document) {
  for (const button of root.querySelectorAll(".resource-item-hero_copy")) {
    button.addEventListener("click", copyResourceLink);
  }
}
