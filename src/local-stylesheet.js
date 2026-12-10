// The CSS pin can differ from the JS pin. Match the repo and release path.
export function loadLocalStylesheet({ owner, project, localUrl }) {
  const prefix = `https://cdn.jsdelivr.net/gh/${owner}/${project}@`;
  const pinned = Array.from(document.querySelectorAll('link[rel~="stylesheet"][href]')).find(
    (link) => !link.disabled && link.href.startsWith(prefix)
      && /^[0-9a-f]{40}\/dist\/styles\.css$/.test(link.href.slice(prefix.length)),
  );
  if (!pinned) return;

  return new Promise((resolve) => {
    const local = document.createElement("link");
    local.rel = "stylesheet";
    local.href = new URL("styles.css", localUrl).href;
    local.media = "not all";

    const finish = (loaded) => {
      window.clearTimeout(timeout);
      local.onload = local.onerror = null;
      if (loaded) {
        local.media = pinned.media;
        pinned.disabled = true;
      } else {
        local.remove();
        console.warn("[wellridge] Local CSS unavailable. Keeping the pinned stylesheet.", local.href);
      }
      resolve();
    };

    const timeout = window.setTimeout(() => finish(false), 3000);
    local.onload = () => finish(true);
    local.onerror = () => finish(false);
    pinned.after(local);
  });
}
