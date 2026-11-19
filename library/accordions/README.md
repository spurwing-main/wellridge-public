# Accordions

Opens and closes accordion items with a height animation. One item is open at a time unless configured otherwise.

## Needs

Load one copy of GSAP only, before the project bundle starts. Either:

- Turn on GSAP in the Webflow site settings.
- Load it with a script tag in the site head.

If GSAP is missing, the script logs a warning and the accordions stay as built.

## Element structure

```text
Accordion           data-accordion="component"
  Item              data-accordion="item"
    Trigger         data-accordion="trigger"   (a button element)
      Title text
      Arrow
    Content         data-accordion="content"
      Content inner (all padding and spacing go here)
        Answer text
  Item ...
```

In the Designer:

- Make the trigger a real `button` element. Use an element with its tag set to `button`, not a link or a div. An item whose trigger is not a button is skipped and the browser console shows a warning.
- Put the content inside an inner wrapper. The script sets the content element to height 0 when closed. Padding or a border on the content element itself would still show, so put them on the inner wrapper.
- Items can come from a CMS list. Put `data-accordion="item"` on the collection item.
- An accordion can sit inside another accordion's content. Each item belongs to its nearest accordion.

## Data attributes

| Attribute                                  | On         | What it does                                                                           |
| ------------------------------------------ | ---------- | -------------------------------------------------------------------------------------- |
| `data-accordion="component"`               | wrapper    | Marks one accordion. Settings on it apply to its own items.                            |
| `data-accordion="item"`                    | each item  | One question and answer.                                                               |
| `data-accordion="trigger"`                 | button     | Opens and closes its item.                                                             |
| `data-accordion="content"`                 | panel      | The part that opens and closes.                                                        |
| `data-accordion-close-others="false"`      | wrapper    | Lets more than one item stay open. Leave it off for one open at a time.                |
| `data-accordion-first-open="true"`         | wrapper    | Opens the first item when the page loads. Leave it off for all items closed.           |
| `data-accordion-closed`                    | panel      | Optional. Keeps a closed panel at height 0 before the script runs. See CSS below.      |

## What the script changes

| When                  | Item              | Trigger                       | Content                                              |
| --------------------- | ----------------- | ----------------------------- | ---------------------------------------------------- |
| Every item, at start  |                   | `aria-controls` = content id  | gets an id (`accordion-content-1` and so on) if it has none |
| Closed                | no `is-open`      | `aria-expanded="false"`       | `inert`, height 0, overflow hidden                   |
| Open                  | `is-open` class   | `aria-expanded="true"`        | no `inert`, no fixed height                          |

The open and close animation takes 0.4 seconds. When the visitor has reduced motion turned on, it changes at once.

After an item opens, the script removes the fixed height, so the content can grow or shrink with the window.

The script sets up the accordions once, when the page loads. Items added to the page later do not open or close.

## CSS

This is the minimal CSS the script needs. Keep its ordinary styling in Webflow. The script sets the height itself with GSAP. It does not use the grid 0fr to 1fr method, so do not add a height or grid rows for the open state.

Use the `is-open` combo class on the item in the Designer for the open look, or add this to the site CSS:

```css
[data-accordion="trigger"] {
  width: 100%;
  cursor: pointer;
}

/* Arrow points down when closed and up when open */
[data-accordion="item"] .accordion_arrow {
  transition: transform 0.4s ease;
}
[data-accordion="item"].is-open .accordion_arrow {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  [data-accordion="item"] .accordion_arrow {
    transition: none;
  }
}
```

`.accordion_arrow` is an example class. Use the class of the project's arrow.

Do not give the content element a fixed height, padding or a border. The script owns its height.

Before the script runs, all content shows, so the page jumps when closed items collapse. To avoid that, start closed panels at height 0 in Webflow:

1. Add `data-accordion-closed` to each content element that starts closed. Leave it off the first item's content when `data-accordion-first-open="true"` is set.
2. Add this to the site CSS:

   ```css
   html:not([data-modules-ready]) [data-accordion-closed] {
     height: 0;
     overflow: hidden;
   }
   ```

The starter adds `data-modules-ready` to the page once the modules have started. From then on the script sets the height. If the script does not load, content with this attribute stays hidden.

## Keyboard and screen readers

- The trigger is a button, so Tab reaches it and Enter or Space opens and closes it.
- `aria-expanded` tells screen readers whether the item is open.
- `aria-controls` links the trigger to its content.
- Closed content has `inert`, so screen readers skip it and Tab does not move into links or fields inside it.
- There are no arrow-key shortcuts between items. Tab moves from one trigger to the next.

## Add it to a project

1. Copy `accordions.js` and `accordions.test.js` into the project's `src/modules/`.
2. In `src/modules/index.js`:

   ```js
   import { initAccordions } from "./accordions.js";

   export const modules = [
     { name: "accordions", init: initAccordions },
   ];
   ```

3. Make sure GSAP loads before the bundle.
4. Run `npm test`.
