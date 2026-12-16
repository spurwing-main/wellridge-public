# Wellridge site code

Site JavaScript, with commit-pinned delivery to Webflow. Edit site CSS in Webflow.

```text
src/              source and module tests
dist/bundle.js    generated bundle served from jsDelivr
dist/image-carousel-runtime.js   on-demand carousel script
loader.js         source selection and development panel
library/          implemented modules and setup instructions
docs/             loader settings and module-writing instructions
dev.mjs           local server
tag.mjs           pinned script tag
```

## Start a project

1. Create a fresh repository from the template without its Git history.
2. Set package.json name; README title; loader namespace and label; and
   matching identity expectations in tests. Keep the lockfile in sync. Before: package/namespace `project-starter` / `starter`.
   After: the client’s package name / short project name. See
   [loader settings](docs/loader.md#configuration).
3. Run `npm install`. Copy needed modules and tests from `library/` into
   `src/modules/`. Retain their Webflow setup notes under `docs/` before removing
   unused library copies.
4. Put each independent behaviour in `src/modules/` and register it under the
   [module instructions](docs/modules.md). Keep ordinary
   styling editable in Webflow; add focused tests for complex or high-risk code.
5. Run existing tests and build. Commit source and generated bundle together;
   never edit `dist/bundle.js` by hand.

## Commands

Run from the code repository.

| Command | Result |
|---|---|
| `npm install` | Install dependencies. |
| `npm run dev` | Serve `/bundle.js` and `/image-carousel-runtime.js` on `http://127.0.0.1:5500`. |
| `npm test` | Run tests once. |
| `npm run test:watch` | Watch tests. |
| `npm run build` | Generate the JavaScript bundle and carousel runtime. |
| `npm run tag` | Print the tag for the current commit. |
| `npm run tag -- REF` | Print the tag for a specific Git revision. |

The tag command checks that the revision is on origin and the required JavaScript
files exist. For the current commit it also compares them with a clean build.

## Webflow custom CSS

Edit native styles in the Style panel. The CSS embeds inside **Global code**
are the source of truth for site-wide custom CSS. Edit the relevant embed directly
and preserve their order. Each embed uses the original filename, such as `nav-scroll.css`.
Keep the two logo filter SVGs and any styles that bind to Webflow fields in place.

Local and Live select JavaScript only. Preview CSS edits in Webflow and publish
through Webflow when ready. There is no CSS build, stylesheet pin or local CSS server.

## Release

1. Run tests and build. Commit source, loader and generated bundle together.
2. Push, then generate its tag.
3. Install it once in the site-wide head, without `async`/`defer`, before
   gated content can paint.
4. Publish in Webflow and check the served version and behaviour.

Git push and Webflow publish are separate. To return to an earlier release,
generate its tag and replace the current one in the same head location.

Release selection, deliberate Local mode and visibility recovery are described
in the [loader reference](docs/loader.md). Production uses the pinned source.
Content stays visible without the loading class. Check `readyTimeout` before release; recovery does not prove startup success.

## Repository files

Commit `dist/`: the CDN serves both generated files. `.gitattributes` keeps text endings
consistent and marks generated files; `.gitignore` excludes dependencies,
credentials and temporary files.
