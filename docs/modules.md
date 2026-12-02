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

Add `data-text-reveal` to an H1–H6, its Webflow Title wrapper or a blockquote. Leave the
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

### Section triggers and staggered cards

Put `data-text-reveal-trigger` on the section. Its top reaching the configured
viewport position starts all the reveals belonging to it. Put
`data-text-reveal-group` on the card grid or Webflow Collection List and
`data-text-reveal-item` on each card or Collection Item. Inside a card,
mark each part you want to animate with `data-text-reveal`. These parts
start in DOM order. To reveal the whole card first, put `data-text-reveal`
on the card itself as well. An item with no marked descendants reveals as a
whole card. Leave both attributes off a card that should stay entirely static.

```html
<section data-text-reveal-trigger>
  <h2 data-text-reveal>Our services</h2>
  <div data-text-reveal-group>
    <article data-text-reveal-item>
      <img data-text-reveal src="strategy.jpg" alt="Strategy workshop">
      <h3 data-text-reveal>Strategy</h3>
      <p>This copy stays visible.</p>
    </article>
    <article data-text-reveal-item>
      <h3 data-text-reveal>Marketing</h3>
      <a data-text-reveal href="/marketing">Explore marketing</a>
    </article>
    <article data-text-reveal-item>
      <h3 data-text-reveal>Commerce</h3>
    </article>
  </div>
</section>
```

| Webflow attribute | Placement | Optional value in seconds |
| --- | --- | --- |
| `data-text-reveal-group` | Card grid or list | Gap between card starts, e.g. `0.20`. Defaults to `bloom.stagger` (0.12). |
| `data-text-reveal-delay` | Same grid or list | Wait before the first card. Defaults to `bloom.groupDelay` (0.12), in addition to the shared `bloom.delay`. |
| `data-text-reveal-item` | Each card | Gap between its marked parts. Defaults to `bloom.itemStagger` (0.06). |

With these defaults and zero shared delay, the heading starts at 0ms. Card 1’s
image and title start at 120ms and 180ms. Card 2’s title and link start at
240ms and 300ms. Card 3’s title starts at 360ms. A numeric `0` removes the
corresponding gap. Without a section trigger, the grid triggers its own group
and standalone text triggers itself. Nested trigger sections start independently.

Images, links and whole cards use the feathered mask and fade directly on
their original element. Text headings, paragraphs explicitly marked inside a
card, and blockquotes also support the separate blurred text layer. Keep the
loading-state CSS on `[data-text-reveal]` so it hides just the marked parts.
