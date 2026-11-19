# Loader reference

The loader loads the bundle from its own pinned commit. Production ignores URL
and session code-source overrides, including requests with `?dev=1` or `?mode=dev`.

## Configuration

Edit `DEFAULTS` in `loader.js` when starting a project.

| Setting | Use |
| --- | --- |
| `namespace` | Global object, session key and readiness class prefix |
| `label` | Development panel title |
| `environment` | Development default: `live` or `local` |
| `localBase` | Local server or explicitly trusted tunnel base URL |
| `probeTimeout` | Local check timeout; default 900ms |
| `readyTimeout` | Visibility recovery timeout; default 4000ms |

The loader reads the repository and commit from its own jsDelivr address.
`npm run tag` generates the tag for the current commit. The loader requests
`dist/bundle.js` at that same commit.
The address must be on cdn.jsdelivr.net and name a full 40-character commit.
A branch or tag such as `@main` is refused: the loader loads no bundle, logs one
error and shows the page.

## Development hosts and source selection

Development hosts are `localhost`, `127.0.0.1`, `[::1]` and hosts ending in
`.webflow.io`. Other hosts always load the pinned live bundle, without a local
check or development panel. Query flags cannot turn another host into a
development host.

On a development host, the environment is selected in this order:

1. URL `env` value.
2. The panel's stored session value.
3. `DEFAULTS.environment`.

| Environment | Result on a development host |
| --- | --- |
| `local` | Check the local bundle; use live if unavailable |
| `live` | Load the pinned live bundle without a local check |

Use `?env=local` or select Local in the panel to request a local check. A trusted
`DEFAULTS.environment` of `local` also deliberately selects Local. With the
default `live` setting, starting the dev server alone does not trigger a request.
Use `?env=live` to skip local checking. The panel stores its selected environment
in `sessionStorage`, so it lasts only in the current tab. `?dev=0` or `?mode=live`
hides the panel and ignores the stored environment; an explicit `env` value still
applies on a development host.

If a local check succeeds but the local module request fails, the loader requests
the live bundle once. A failed live module request is not retried. Neither
failure cancels the visibility recovery timeout.

## Local server and tunnels

`npm run dev` serves the bundle at `http://127.0.0.1:5500/bundle.js`, on this
computer only. If the build fails, it returns the build error and the loader logs
it before using the live bundle.

Chrome may ask to allow the site to reach devices on your local network. If it is
declined, Local mode cannot reach the local server and the loader uses the live bundle.
On development hosts, `?local=` can select an HTTP(S) loopback URL or a URL on an
explicitly configured tunnel origin. An origin includes the scheme, hostname and
port: a matching suffix or a different port is not enough.

Configure a tunnel in `DEFAULTS.localBase` or on the trusted loader tag:

```html
<script
  src="https://cdn.jsdelivr.net/gh/OWNER/REPOSITORY@COMMIT/loader.js"
  data-local-base="https://YOUR-TUNNEL.example"></script>
```

The tag's valid base takes priority over the default base. Both configured origins
are eligible for development URL overrides; there is no general tunnel-domain
allowance. A base must be an absolute HTTP(S) URL without credentials, query or
fragment. A path is allowed; the loader appends `/bundle.js`.

An invalid or untrusted `?local=` value is ignored. The loader keeps the valid
configured base; if neither configured base is valid, it uses live without a local
request. Production ignores `?local=` even when the tag configures a tunnel.

## Panel and release revision

On development hosts, the panel appears when a local bundle responds, an override
is active, or `?dev=1` is present. It shows the selected environment, source and
commit. Its controls select an environment or reset URL and stored overrides.

Release code comes from the trusted loader tag or `DEFAULTS`, never a query
parameter.

## Readiness and visibility

Install the trusted loader tag once in the site-wide head, without `async` or
`defer`, before the content it gates can paint. A footer or body-component loader
can add its loading state after content has already appeared.

For namespace `example`, the loader creates `window.example.boot`, writes
`data-project-namespace="example"` and adds `example-loading` to `html`.
The boot object exposes the resolved configuration and `ready()`.

The bundle:

1. Starts each module in list order.
2. Waits collectively for all returned startup results to settle.
3. Adds `data-modules-ready` and calls `ready()` after every startup attempt settles.

A thrown error or rejected promise is logged without stopping other modules from
starting. The marker means the attempts settled, not that every module succeeded.

The loader also calls `ready()` when `readyTimeout` expires, including while a
module is still pending or after a failed bundle load. It removes `example-loading`
and adds `example-ready`; the timeout and ready class recover visibility, not
prove module startup finished or succeeded.

Gate hidden animation states only on the loading class:

```css
html.example-loading [data-anim] { opacity: 0; }
html.example-ready [data-anim] { opacity: 1; }
```

Content must remain visible when the loader does not run and the loading class
is absent. Do not hide content merely because the ready class is absent.
