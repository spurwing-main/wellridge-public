# Wellridge site code

Site JavaScript and custom CSS, with commit-pinned delivery to Webflow.

```text
src/              source and module tests
dist/bundle.js    generated bundle served from jsDelivr
dist/styles.css   generated stylesheet served from jsDelivr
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
| `npm run dev` | Serve `/bundle.js` and `/styles.css` on `http://127.0.0.1:5500`. |
| `npm test` | Run tests once. |
| `npm run test:watch` | Watch tests. |
| `npm run build` | Generate the JavaScript bundle and stylesheet. |
| `npm run build:css` | Generate only `dist/styles.css`. |
| `npm run tag` | Print the tag for the current commit. |
| `npm run tag -- REF` | Print the tag for a specific Git revision. |
| `npm run tag:css -- REF` | Print the stylesheet link for a Git revision. Omit `REF` to use the current commit. |

Both tag commands require a revision on origin and check that its generated file
exists. For the current commit, they also verify it against a clean build. An
earlier commit uses the generated file checked in at the time of that release.

## Webflow custom CSS

Use the Webflow Style panel for native styles. Maintain custom CSS in
`src/styles/` and JavaScript modules in `src/modules/`. Register CSS sources in
`src/styles/index.css`, which preserves the cascade from the original Global
Code embeds. Import shared styles once, including the rule set used by both
Resources lists. Run `npm run build:css` after changing CSS.

For local Webflow testing, run `npm run dev` and point the Global Code stylesheet
link at your HTTPS tunnel to port `5500`, for example
`https://wellridge.beta.localcan.dev/styles.css`. Refresh Preview to pick up CSS
edits. Open `.tmp/styles.css` in VS Code to read the formatted dev output. The
dev server updates it as you edit and keeps its source map in a separate file.
`dist/styles.css` is the minified release build. Restore the pinned CDN link
before sharing Preview or publishing to the review site.

For colleague and client review, replace the local stylesheet link in
**Global Code → Custom stylesheet** with the link from `npm run tag:css`.
That uses the uploaded stylesheet from an exact Git commit over HTTPS, so
reviewers can load the same CSS with your dev server and tunnel stopped.
For a staging review, confirm the stylesheet loads after publishing to the
Webflow staging domain, then share the staging page URL. Use a new commit and
replace the link for each revision. Keep the prior link for rollback.

After the CSS revision is on origin, run `npm run tag:css` and verify that the
pinned URL serves the expected `dist/styles.css`. Use the generated link in one
Global Code embed at the start of its CSS group. During the switch, retain the
SVG markup for `wellridge-logo-navy` and `wellridge-logo-cream`, marking their
root SVGs with `data-wellridge-logo-filter="navy"` and
`data-wellridge-logo-filter="cream"`. Mark the example map iframe in the Style
guide with `data-wellridge-style-guide-map`. Those attributes replace the
original inline positioning and border styles. Remove the migrated `<style>`
blocks and the replaced inline declarations after the pinned URL is verified.
Check the unpublished draft with the new link, including both proof logo
filters, the Designer-only rules and at least one page beyond Home. For the
first cutover, retain the original embed sources for rollback. Later CSS
rollbacks can use a previously verified stylesheet link.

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
