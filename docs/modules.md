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

See [Image carousel](image-carousel.md) for the native slide, Hero slot, image dimensions and responsive behaviour.

See [native accordions](accordions.md) for the Webflow markup and setup styles.

## Element reveals

Entrances run only when the current page URL includes `?animations=1` (or
`&animations=1` alongside other parameters) and the visitor allows motion.
Ordinary visits, including `?animations=0`, show the text and cards immediately.
The choice lasts for that URL only. Nav and Footer link hovers and the Footer W
use their own styles and module.

Set `data-anim-reveal` on the element that should animate. A wrapper reveals
its contents together. Mark separate descendants when they should start at
different times. Images, links, cards, paragraphs and quotes can all be direct
targets. Leave static elements unmarked.

| Value | Effect |
| --- | --- |
| `fade` (also the default for an empty value) | The existing radial bloom and whole-element fade. |
| `up` | A 20px rise into the authored position with a fade to the authored opacity over 450ms. |
| `off` | Keep this element static. Useful as the default for an optional component reveal. |

Both effects wait for fonts, use the same scroll triggers and stagger timing,
reveal immediately on keyboard focus, and respect reduced motion. If the
loader has already exposed an in-view element, it stays visible.

The Webflow site-head loading rule uses the same attribute.

```css
@media screen and (prefers-reduced-motion: no-preference) {
  html.wellridge-loading.wellridge-reveal-demo:not(.wf-design-mode) [data-anim-reveal]:not([data-anim-reveal="off" i]):not(:focus-within),
  html.wellridge-loading.wellridge-reveal-demo:not(.wf-design-mode) [data-anim-reveal-group]:not([data-anim-reveal-group="off" i]) [data-anim-reveal-item]:not([data-anim-reveal], :has([data-anim-reveal]:not([data-anim-reveal="off" i])), :focus-within) {
    opacity: 0;
  }
}
```

Edit the `bloom` settings at the top of [text-reveal.js](../src/modules/text-reveal.js).
`fadeDuration` is the time in seconds for the whole heading to reach
`baseOpacity`. `bloomDuration` is the time in seconds for the mask to finish
travelling. Either can run longer. Set `baseOpacity` to 0 for the mask-only reveal.

Increase `featherPct` for a wider fade or `blurPx` for a more defocused edge.
Set `blurOpacity` to 0 to remove the blurred band. The separate `rise` settings control the distance, duration and easing of `up`.
The `bloom` block controls
easing, delay, scroll position, mask shape and origin. After editing, run
`npm run build` in `public/` and reload the local heading preview.

### Section triggers and staggered cards

Put `data-anim-reveal-trigger` on the section. Its top reaching the configured
viewport position starts all the reveals belonging to it. Put
`data-anim-reveal-group` on the card grid or Webflow Collection List and
`data-anim-reveal-item` on each card or Collection Item. Inside a card,
mark each part you want to animate with `data-anim-reveal`. These parts
start in DOM order. To reveal the whole card first, put `data-anim-reveal`
on the card itself as well. An item with no marked descendants reveals as a
whole card. Leave both attributes off a card that should stay entirely static.

```html
<section data-anim-reveal-trigger>
  <h2 data-anim-reveal="fade">Enter Japan without setting up a Japanese company</h2>
  <div data-anim-reveal-group data-anim-reveal-stagger="0.16">
    <article data-anim-reveal-item="0.06">
      <div class="benefit-card_media" data-anim-reveal="fade">
        <img src="strategy.jpg" alt="Strategy workshop">
        <h3>Strategy</h3>
      </div>
      <p data-anim-reveal="fade">Explore the opportunity for your brand.</p>
    </article>
    <!-- Repeat the article for each card. -->
  </div>
</section>
```

| Webflow attribute | Placement | Optional value in seconds |
| --- | --- | --- |
| `data-anim-reveal-group` | Card grid or list | Marks the group. Existing numeric values still set the gap when a separate stagger is omitted. |
| `data-anim-reveal-stagger` | Same grid or list | Seconds between consecutive card starts. Defaults to `bloom.stagger` (0.12). |
| `data-anim-reveal-delay` | Same grid or list | Wait before the first card. Defaults to `bloom.groupDelay` (0.12), in addition to the shared `bloom.delay`. |
| `data-anim-reveal-item` | Each card | Gap between its marked parts. Defaults to `bloom.itemStagger` (0.06). |

In the Benefits example the heading starts at 0ms. The image and title share a
wrapper and begin together at 120ms, 280ms and 440ms across the three cards.
Each body starts 60ms after its own image and title. A numeric `0` removes the
corresponding gap. Without a section trigger, the grid triggers its own group
and standalone text triggers itself. Nested trigger sections start independently.
The value `off` disables a section trigger or group on that instance.

In Webflow, select a Homepage section instance and edit **Animation → Card stagger
(seconds)**. Home uses 0.16 for Benefits, 0.08 for Diagnostic accordion rows,
0.14 for Services, 0.12 for Featured Case Studies and 0.10 for Latest Resources.
Featured Case Studies and the closing CTA also expose **Section reveal**. Their
shared default is `off` and the Home placements use `fade`.

For `fade`, containers and media use the radial mask directly on their original
element. Simple headings, paragraphs and blockquotes also support the separate
blurred text layer. The loading rule also covers whole-card fallback items.
