# Wellridge site code

Site JavaScript, a commit-pinned loader and modules to copy into a project.

```text
src/              source and module tests
dist/bundle.js    generated bundle served from jsDelivr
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
| `npm run dev` | Serve http://127.0.0.1:5500/bundle.js. |
| `npm test` | Run tests once. |
| `npm run test:watch` | Watch tests. |
| `npm run build` | Generate the bundle. |
| `npm run tag` | Print the tag for the current commit. |
| `npm run tag -- REF` | Print the tag for a specific Git revision. |

`npm run tag` refuses a commit that is not on origin. For the current commit it
also refuses a `dist/bundle.js` that was not built from it. An earlier commit is
not rebuilt, so rollback uses the bundle checked when it was released.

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

Commit `dist/`: the CDN serves its bundle. `.gitattributes` keeps text endings
consistent and marks generated files; `.gitignore` excludes dependencies,
credentials and temporary files.
