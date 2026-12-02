import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const installed = new WeakSet();
const artwork = ".component_footer :is(img.footer-w, img.wr-footer-w)";

function reveal(mark) {
  const motion = gsap.matchMedia();
  motion.add("(prefers-reduced-motion: no-preference)", () => {
    gsap.fromTo(mark, {
      translate: "0% 100%",
      clipPath: "inset(0% 0% 100% 0%)",
      filter: "blur(5px) opacity(0%)",
    }, {
      // Equal translation and bottom inset keep the lower edge of the mask still.
      translate: "0% 0%",
      clipPath: "inset(0% 0% 0% 0%)",
      filter: "blur(0px) opacity(100%)",
      duration: 1,
      ease: "power3.out",
      scrollTrigger: {
        trigger: mark.offsetParent,
        // The W is top-aligned on desktop and bottom-aligned on mobile.
        start: () => `top+=${mark.offsetTop + mark.offsetHeight / 2} bottom`,
        once: true,
      },
      onComplete: () => motion.revert(),
    });
  });
}

export function initFooterReveal(root = document) {
  const doc = root.ownerDocument ?? root;
  if (!doc.defaultView?.matchMedia || doc.documentElement.classList.contains("wf-design-mode")) return;

  const marks = [...root.querySelectorAll(artwork)];
  if (root.matches?.(artwork)) marks.unshift(root);
  for (const mark of marks) {
    if (installed.has(mark)) continue;
    installed.add(mark);

    gsap.registerPlugin(ScrollTrigger);
    if (mark.complete) reveal(mark);
    else mark.addEventListener("load", () => reveal(mark), { once: true });
  }
}
