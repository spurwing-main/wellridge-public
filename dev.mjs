import { context } from "esbuild";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const port = Number.parseInt(process.env.PORT || "5500", 10);
const stylesheetFile = ".tmp/styles.css";
const scriptBuild = (entry) => context({
  entryPoints: [entry],
  bundle: true,
  format: "esm",
  sourcemap: "inline",
  write: false,
});
const script = await scriptBuild("src/index.js");
const carousel = await scriptBuild("src/modules/image-carousel-runtime.js");
const stylesheet = await context({
  entryPoints: ["src/styles/index.css"],
  bundle: true,
  minify: false,
  outfile: stylesheetFile,
  sourcemap: "linked",
  logOverride: { "css-syntax-error": "error" },
});
await stylesheet.watch();

const routes = new Map([
  ["/bundle.js", { build: script, contentType: "application/javascript" }],
  ["/image-carousel-runtime.js", { build: carousel, contentType: "application/javascript" }],
  ["/styles.css", { build: stylesheet, file: stylesheetFile, contentType: "text/css; charset=utf-8" }],
  ["/styles.css.map", { build: stylesheet, file: `${stylesheetFile}.map`, contentType: "application/json" }],
]);

createServer(async (request, response) => {
  const path = new URL(request.url || "/", `http://${request.headers.host}`).pathname;
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Cache-Control", "no-store");

  if (request.method === "OPTIONS") {
    response.writeHead(204, { "Access-Control-Allow-Methods": "GET, OPTIONS" });
    response.end();
    return;
  }

  const route = routes.get(path);
  if (route) {
    try {
      const { outputFiles } = await route.build.rebuild();
      const contents = route.file ? await readFile(route.file) : outputFiles[0].contents;
      response.writeHead(200, { "Content-Type": route.contentType });
      response.end(contents);
    } catch (error) {
      console.error(`[dev] The build for ${path} failed.`, error);
      response.writeHead(500, { "Content-Type": "text/plain" });
      response.end(`The local build failed. ${error.message}`);
    }
    return;
  }

  response.writeHead(404);
  response.end("Not found");
}).listen(port, "127.0.0.1", () => {
  console.log(`The local bundle is at http://127.0.0.1:${port}/bundle.js`);
  console.log(`The local stylesheet is at http://127.0.0.1:${port}/styles.css`);
  console.log(`Open ${stylesheetFile} for the readable CSS build.`);
});
