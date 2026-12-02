# Site modules

Keep one independent behaviour per file. Export its start function:

```js
// src/modules/example.js
export function initExample(root = document) {
  for (const element of root.querySelectorAll("[data-example]")) {
    // Add the module action here.
  }
}
```

Import it in `src/modules/index.js` and add
`{ name: "example", init: initExample }` to the modules array.

- Array order sets start-call order.
- Returned startup promises settle before the module-ready marker; each module
  handles its dependencies.
- A startup fault does not stop other modules.
- Add shared utilities when two or more modules need them.

Use `data-*` hooks to connect Webflow and code. Keep visual values in Webflow/CSS
and add focused tests for complex or high-risk behaviour.

See [startup and visibility](loader.md#readiness-and-visibility) for the
loader/bundle contract. Follow the selected module’s own setup and restart
instructions; a settled startup attempt does not prove success.

See [native accordions](accordions.md) for the Webflow markup and setup styles.

## Heading corner bloom

Add `data-text-reveal` to an H1–H6 or its Webflow Title wrapper. Leave the
value empty. Remove the attribute from Paragraph wrappers and body copy so
Webflow’s loading-state CSS also leaves them visible on first paint.

After the fonts settle, the whole heading starts to fade in and a radial mask
brings it up to full contrast. Both start at the same scroll trigger. The
heading keeps its natural wrapping. Keyboard focus reveals the text immediately,
and reduced motion displays the original heading. If the loader’s four-second
fallback already exposed an in-view heading, it stays visible.

Edit the `bloom` settings at the top of [text-reveal.js](../src/modules/text-reveal.js).
`fadeDuration` is the time in seconds for the whole heading to reach
`baseOpacity`. `bloomDuration` is the time in seconds for the mask to finish
travelling. Either can run longer. Set `baseOpacity` to 0 for the mask-only reveal.

Increase `featherPct` for a wider fade or `blurPx` for a more defocused edge.
Set `blurOpacity` to 0 to remove the blurred band. The same block controls
easing, delay, scroll position, mask shape and origin. After editing, run
`npm run build` in `public/` and reload the local heading preview.
