import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { initResourceFilters } from "./resource-filters.js";

let hero, listing, all, news, shortcut;
beforeEach(() => {
  document.body.innerHTML = `
    <div class="resources-hero"><a href="#posts" data-resource-type="News"><span>News</span></a></div>
    <div id="posts"><form class="resources-list_filters" fs-list-element="filters">
      <input type="radio" name="filters-type" value="" fs-list-field="type">
      <input type="radio" name="filters-type" value="News" fs-list-field="type">
    </form></div>`;
  hero = document.querySelector(".resources-hero");
  shortcut = hero.querySelector("span");
  listing = document.getElementById("posts");
  listing.scrollIntoView = vi.fn();
  [all, news] = listing.querySelectorAll("input");
});

afterEach(() => document.body.replaceChildren());

it("makes All the reset choice and lets Finsweet handle a single change", () => {
  initResourceFilters();
  initResourceFilters();
  expect(all.checked).toBe(true);
  const change = vi.fn();
  listing.addEventListener("change", change);
  shortcut.click();
  expect(change).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(news);
  expect(listing.scrollIntoView).toHaveBeenCalledTimes(1);
  shortcut.click();
  expect(change).toHaveBeenCalledTimes(1);
  all.form.reset();
  expect(all.checked).toBe(true);
});

it("keeps an earlier selection and supports more than one hero", () => {
  const second = hero.cloneNode(true);
  document.body.prepend(second);
  news.checked = true;
  initResourceFilters();
  expect(news.checked).toBe(true);
  expect(all.defaultChecked).toBe(false);
  all.click();
  second.querySelector("span").click();
  expect(news.checked).toBe(true);
});

it("preserves modified clicks and native links without a usable radio", () => {
  initResourceFilters();
  const click = (options = {}) => {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, ...options });
    // Check whether the module intercepted the link, then stop jsdom navigating.
    hero.addEventListener("click", (e) => {
      expect(e.defaultPrevented).toBe(false);
      e.preventDefault();
    }, { once: true });
    shortcut.dispatchEvent(event);
  };
  click({ metaKey: true });
  click({ ctrlKey: true });
  news.disabled = true;
  click();
  listing.remove();
  click();
  expect(listing.scrollIntoView).not.toHaveBeenCalled();
});
