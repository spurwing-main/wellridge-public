import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadLocalStylesheet } from "./local-stylesheet.js";

const boot = { owner: "spurwing-main", project: "wellridge-public", localUrl: "https://dev.example/site/bundle.js" };
const pin = `https://cdn.jsdelivr.net/gh/spurwing-main/wellridge-public@${"a".repeat(40)}/dist/styles.css`;
let pinned;

beforeEach(() => {
  document.head.innerHTML = `<link rel="stylesheet" href="/webflow.css">
    <link rel="stylesheet" href="${pin}" media="screen"><style></style>`;
  pinned = document.querySelectorAll("link")[1];
  vi.useFakeTimers();
});
afterEach(() => {
  document.head.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("enables the local sheet in place only after it loads", async () => {
  const pending = loadLocalStylesheet(boot);
  const local = pinned.nextElementSibling;
  expect(local.href).toBe("https://dev.example/site/styles.css");
  expect(local.media).toBe("not all");
  expect(pinned.disabled).toBeFalsy();
  local.dispatchEvent(new Event("load"));
  await pending;
  expect(pinned.disabled).toBe(true);
  expect(local.media).toBe("screen");
  expect(local.nextElementSibling.tagName).toBe("STYLE");
  expect(document.querySelector("link").disabled).toBeFalsy();
});

it.each(["error", "timeout"])("retains the pin on %s, including a late load", async (failure) => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const pending = loadLocalStylesheet(boot);
  const local = pinned.nextElementSibling;
  if (failure === "error") local.dispatchEvent(new Event("error"));
  else vi.runAllTimers();
  await pending;
  local.dispatchEvent(new Event("load"));
  expect(local.isConnected).toBe(false);
  expect(pinned.disabled).toBeFalsy();
});

it("leaves other stylesheets alone when the project pin is absent", () => {
  pinned.href = pin.replace("wellridge-public", "other-project");
  expect(loadLocalStylesheet(boot)).toBeUndefined();
  expect(document.querySelectorAll("link")).toHaveLength(2);
});
