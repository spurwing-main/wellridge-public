import { context } from "esbuild";
import { createServer } from "node:http";

const port = Number.parseInt(process.env.PORT || "5500", 10);
const scriptBuild = (entry) => context({
  entryPoints: [entry],
  bundle: true,
  format: "esm",
  sourcemap: "inline",
  write: false,
});
const script = await scriptBuild("src/index.js");
const carousel = await scriptBuild("src/modules/image-carousel-runtime.js");

const routes = new Map([
  ["/bundle.js", { build: script, contentType: "application/javascript" }],
  ["/image-carousel-runtime.js", { build: carousel, contentType: "application/javascript" }],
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
      response.writeHead(200, { "Content-Type": route.contentType });
      response.end(outputFiles[0].contents);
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
});
