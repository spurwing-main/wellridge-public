const container = ".meetings-iframe-container[data-src]";
const loader = "https://static.hsappstatic.net/MeetingsEmbed/ex/MeetingsEmbedCode.js";

export function initSchedulingWidgets(root = document) {
  if (!root.querySelector(container)) return;

  const doc = root.ownerDocument || root;
  const meetings = doc.defaultView?.hbspt?.meetings;
  if (meetings?.create) {
    meetings.create(container);
    return;
  }
  if (doc.querySelector(`script[src="${loader}"]`)) return;

  const script = doc.createElement("script");
  script.src = loader;
  script.async = true;
  doc.head.append(script);
}
