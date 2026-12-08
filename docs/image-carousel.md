# Image carousel

Use the existing **Image carousel** element inside the About hero. In Webflow, populate its list with reusable **Image carousel slide** instances. The carousel can also appear on another page. Its class and structure activate the module.

```html
<div class="img-carousel splide" role="group" aria-label="Team photos">
  <div class="img-carousel_track splide__track" tabindex="0">
    <div class="img-carousel_list splide__list">
      <!-- Render one direct child here for each slide in the Hero's slot. -->
      <div class="img-carousel_slide splide__slide">
        <img class="img-carousel_img" src="team-photo.webp"
             width="960" height="641" alt="Team members at a workshop">
      </div>
    </div>
  </div>
</div>
```

## Native slide and slot

1. Use one of the saved slide blocks as the definition of **Image carousel slide**. Keep its native Image and expose its image source on the component. Keep the image’s alt text editable per instance or inherited from its asset. Use an empty alt for a purely decorative photo. Keep IDs off the slide and image because Splide clones the slide while looping.
2. The About owner places the Hero’s slide slot inside `.img-carousel_list`. Render a slide root as each direct list child. Inspect the rendered HTML in Preview after inserting and reordering instances. The carousel root stays a plain element.
3. Supply intrinsic image dimensions matching each file. Width and height attributes allow the browser to reserve the correct ratio before download. Check the rendered attributes when replacing a photograph, including a portrait-to-landscape swap. Retain Webflow’s responsive sources and use eager loading for the visible hero photos. Use a pre-cropped asset for a specific art-directed crop.
4. Give the root a short name appropriate to the placement and locale. Add `tabindex="0"` to the track for native keyboard scrolling before enhancement. The runtime supplies controls outside the track and localises them from the nearest English or Japanese language setting.

## Layout and interaction

| Viewport | Visible images | First looping count |
| --- | ---: | ---: |
| From 992px | 5 | 6 |
| 768–991px | 3.5 | 4 |
| Through 767px | 2.5 | 3 |

An empty slide or a slide without an image source occupies no space and contributes no loop clones. The stylesheet owns the slide widths and gap. It centres the original photos vertically and centres the row whenever it fits. A narrow slot changes the photo width proportionally. A very tall asset still determines the row height. The initial overflowing row starts at the first photo. JavaScript measures only the original slides and rechecks when their count or size changes.

On overflow, the site bundle imports `image-carousel-runtime.js` from the same dev server or pinned release. This file bundles Splide and Auto Scroll. Dragging follows the pointer. The release starts at the measured flick velocity and blends towards the continuous scrolling speed. Catching the row again interrupts the coast. The rotation control and photo buttons work with a keyboard. Moving keyboard focus into the row or selecting a photo button pauses automatic motion until Play. Hovering keeps the strip moving and pressing directly on it holds its position.

Each photo has an 8px corner radius. A small pause/play icon has a 44px touch target. Previous and next appear when keyboard focus enters the controls and stay available to assistive technology.

The reduced-motion layout uses the native horizontal scroller and its keyboard controls. The same layout is usable while the runtime loads or if it fails to load. Offscreen and background carousels suspend automatic motion.

Run `npm test` and `npm run build` when changing the feature. Include `dist/image-carousel-runtime.js` with the generated site bundle and stylesheet in the same release.

## Align the first photo with the heading and scroll to the screen edges

Keep the carousel root inside the same centred container as the heading. The component defaults to `--img-carousel-inset: 0px`, so its track fits its parent. The About hero sets `--img-carousel-inset: var(--container--offset)` on the carousel root. This Webflow variable measures the distance from the viewport edge to the container’s content edge. On wide screens it includes the outer margin as well as the container padding.

1. Give the track a border-box width of `calc(100% + 2 * var(--img-carousel-inset))` and a negative inline margin of one inset. The track reaches both screen edges, where the photos are clipped as they scroll.
2. Give the track matching inline padding. The first photo of an overflowing row starts on the heading’s alignment line. A short row stays centred between the two gutters.
3. Pass the same value to Splide through its `padding` option so mounting the carousel preserves the CSS alignment.

For example, at 393px the About content is 361px wide with a 16px offset. The track is 393px wide and the first photo starts at x = 16px. Use this override on placements that span the centred container’s full content width. A carousel in a narrower column can keep the default inset.
