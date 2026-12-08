# Native accordions

Use this contract for the Home Diagnostic rows, the FAQ and other disclosures.
Render the label and body in the page HTML so both are available before the
site bundle loads. Put the setup styles from
[`src/modules/accordions.css`](../src/modules/accordions.css) in Webflow’s global
CSS. Keep the variant’s layout and typography on its Webflow classes.

```html
<div data-accordion="component">
  <details data-accordion="item">
    <summary data-accordion="trigger">
      <span>A fixed price with no long term commitment</span>
      <span data-accordion="icon" aria-hidden="true">↓</span>
    </summary>
    <div data-accordion="content">
      <div><!-- Add the editable body here. --></div>
    </div>
  </details>
</div>
```

- The first child of each `<details>` is its `<summary>`. Bind an editable text
  property inside the summary. The panel can use a text or rich text property.
  Translate both with Webflow Localization. The Home Hero audience selection has
  no effect on these fields.
- Keep the panel as a direct child with automatic height. Put spacing, borders
  and rich text margins on the inner element so the outer panel can collapse to
  zero height. Use an icon whose authored position points down.
- The FAQ uses `.faq-item > details`. Leave `open` on FAQ rows to edit their
  answers in Webflow Design mode. When the script starts in Preview or on the
  site, FAQ rows start closed. Other accordions follow their authored `open`
  state by default.
- A wrapper marked `data-accordion="component"` closes other items in the same
  group when a new one opens. Set `data-accordion-close-others="false"` to keep
  multiple rows open. An item without a group works independently.
- On that wrapper, set `data-accordion-first-open="true"` to start with the
  first item open and the rest closed, or `"false"` to start with all rows
  closed. Both settings apply when the script initialises, with no animation.
- Use the `data-accordion` wrapper for animated groups. With JavaScript
  disabled, each disclosure starts in its authored `open` state and still
  toggles. An authored HTML `name` delegates grouping and initial state to the
  browser.
- Keep FAQ question and answer markup on the FAQ variant. Its plus icon uses a
  separate vertical stroke marked `data-accordion-faq-plus`. The native `open`
  state hides that stroke. Use `data-accordion="icon"` for arrows that rotate.
  Apply FAQ schema only where the page presents a set of questions and answers.

The site loader starts the accordion module as part of the normal bundle.
The panel and icon animate together for 240ms. Reduced motion switches both to
an immediate state change. Run `npm test` and `npm run build` from `public/`.
