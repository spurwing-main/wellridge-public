# Marquee

A row of items that loops sideways for ever. On hover it eases down to half speed and back up when the pointer leaves, like Spurwing's ticker. It eases to a stop while keyboard focus is inside, pauses off screen and stays still for visitors who ask for reduced motion. It takes a Collection List.

It runs on the browser's Web Animations API. It needs no library.

## Element structure

```text
Row            div.marquee        data-marquee
  Track        div.marquee_track  data-marquee-track   (or the Collection List itself)
    Item       div.marquee_item
    Item ...
```

In the Designer:

- Items can come from a CMS list. Either put `data-marquee-track` on the Collection List element, or put the Collection List inside the track. In the second case set the Collection List Wrapper and Collection List to display `contents`, so their items sit straight in the track's row.
- Hooks are data attributes only. Classes are free to rename.

## Style panel

| Class | Settings |
|---|---|
| `marquee` (row) | Overflow hidden. |
| `marquee_track` | Display flex, direction horizontal, gap (any), Flex child "Don't shrink or grow" (`flex: none`), width `max-content`. |
| `marquee_item` | Flex child "Don't shrink or grow". |

Use the track's gap for space between items, not margins on an item. The loop length includes the gap, so the seam matches every other gap.

## Data attributes

| Attribute | On | What it does |
|---|---|---|
| `data-marquee` | row | Marks one marquee. |
| `data-marquee-speed="40"` | row | Pixels per second. Default 40. |
| `data-marquee-direction="right"` | row | Moves to the right. Leave it off for left. |
| `data-marquee-fade` | row | Optional edge fade (CSS below). Set `--marquee-fade` on the row's class to change its width; default `3rem`. |
| `data-marquee-track` | track | The element whose items move. |

## What the script does

1. Finds the items in the track, looking through `display: contents` wrappers. It waits until every item and the row have a width, so images that load late are measured once they arrive.
2. Adds whole copies of the items until the track is at least the row width plus one set. Copies are `inert`, `aria-hidden="true"` and have their ids removed. It removes sets again when the row gets narrower.
3. Measures one set's length as the first copy's left minus the first item's left, gap included, unrounded.
4. Moves the track by that length with `translate`, looping, at the set speed.
5. Watches the row and items for size changes. When the length changes, it keeps the same point in the loop rather than starting again.
6. Eases the speed, never jumps: to half while the pointer is over the track (only on devices that can hover), to a stop while keyboard focus is inside the track, and back to full when either ends. Each change is about 95% done in 0.75 seconds.
7. Pauses while the row is off screen and keeps its speed for when it comes back. Under reduced motion it stays at the start, and it follows a change to that setting at once.
8. Sets `data-marquee-ready` on the row.

## CSS

Only what the Style panel cannot set. Webflow drops `calc()` with a variable on a class, so the fade lives here. Add it to the site CSS (for example a Global code embed):

```css
[data-marquee-fade] {
  mask-image: linear-gradient(
    90deg,
    transparent,
    #000 var(--marquee-fade, 3rem),
    #000 calc(100% - var(--marquee-fade, 3rem)),
    transparent
  );
}

@media (prefers-reduced-motion: reduce) {
  [data-marquee] {
    overflow-x: auto;
  }
}
```

The same CSS is in `marquee.css`.

Under reduced motion the row stays still and the visitor scrolls it sideways by hand. Before the script runs, the row shows the items still.

## Keyboard and screen readers

- Copies are `inert` and `aria-hidden`, so screen readers read each item once and Tab reaches only the originals.
- Focus on a link inside the track eases the row to a stop.
- There is no pause button. Visitors who ask for reduced motion get a still row.

## Add it to a project

1. Copy `marquee.js` and `marquee.test.js` into the project's `src/modules/`.
2. In `src/modules/index.js`:

   ```js
   import { initMarquee } from "./marquee.js";

   export const modules = [
     { name: "marquee", init: initMarquee },
   ];
   ```

3. Add the CSS above to the site.
4. Run `npm test`.

`initMarquee` returns a cleanup function that cancels the animations and any easing, disconnects the observers, removes the listeners and removes the copies. The starter does not call it. It is there for page transitions or content reloads.
