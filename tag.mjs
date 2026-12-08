import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

function refuse(reason) {
  console.error(reason);
  process.exit(1);
}

let remote;
try {
  remote = git("remote", "get-url", "origin");
} catch {
  refuse("There is no origin remote.");
}
const match = remote.match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?$/);
if (!match) refuse("The origin must be a GitHub repository.");
const [, owner, repository] = match;

const [mode, cssRef] = process.argv.slice(2);
const isCss = mode === "--css";
const ref = (isCss ? cssRef : mode) || "HEAD";
const artifact = isCss ? "dist/styles.css" : "dist/bundle.js";
let sha;
try {
  sha = git("rev-parse", "--verify", `${ref}^{commit}`);
} catch {
  refuse(`${ref} is not a commit.`);
}

if (!git("branch", "-r", "--contains", sha, "--list", "origin/*")) {
  refuse(`${sha} is not on origin. Push it, then run git fetch.`);
}

function committedFile(file) {
  try {
    return execFileSync("git", ["show", `${sha}:${file}`], { stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    refuse(`${file} is missing at ${sha}.`);
  }
}

const files = new Map([[artifact, committedFile(artifact)]]);
// Older release and rollback tags can still refer to a single-file bundle.
const carousel = "image-carousel-runtime.js";
if (!isCss && files.get(artifact).includes(carousel)) {
  files.set(`dist/${carousel}`, committedFile(`dist/${carousel}`));
}

// Only HEAD is built: node_modules matches its lockfile. An earlier commit is a
// rollback to a bundle that was checked when it was released.
if (sha === git("rev-parse", "HEAD")) {
  const dir = mkdtempSync(join(tmpdir(), "tag-"));
  let problem = null;
  try {
    execFileSync("git", ["archive", "-o", join(dir, "commit.tar"), sha]);
    execFileSync("tar", ["-xf", join(dir, "commit.tar"), "-C", dir]);
    symlinkSync(resolve("node_modules"), join(dir, "node_modules"));
    execFileSync("npm", ["run", "build", "--silent", "--", "--log-level=warning"], { cwd: dir, stdio: ["ignore", "ignore", "inherit"] });
    for (const [file, committed] of files) {
      if (!readFileSync(join(dir, file)).equals(committed)) {
        problem = `${file} at ${sha} is not built from that commit. Run npm run build and commit.`;
        break;
      }
    }
  } catch {
    problem = `The build of ${sha} failed.`;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  if (problem) refuse(problem);
}

const baseUrl = `https://cdn.jsdelivr.net/gh/${owner}/${repository}@${sha}`;
const tag = isCss
  ? `<link rel="stylesheet" href="${baseUrl}/${artifact}">`
  : `<script src="${baseUrl}/loader.js"></script>`;
console.log(`\n${tag}\n`);
