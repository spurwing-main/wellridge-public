async function copyResourceLink(event) {
  const button = event.currentTarget;
  const status = button.parentElement.querySelector('[role="status"]');
  const url = new URL(button.ownerDocument.location.href);
  url.search = "";
  url.hash = "";

  try {
    await navigator.clipboard.writeText(url.href);
    status.textContent = "Link copied.";
  } catch {
    status.textContent = "Copy this link: " + url.href;
  }
}

export function initResourceShare(root = document) {
  for (const button of root.querySelectorAll(".resource-item-hero_copy")) {
    button.addEventListener("click", copyResourceLink);
  }
}
