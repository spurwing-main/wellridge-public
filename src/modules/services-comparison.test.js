import { afterEach, expect, it } from "vitest";
import { modules } from "./index.js";

const fixture = `
  <div class="services-comparison_scroll">
    <table>
      <thead><tr>
        <th scope="col" data-table-hidden-cell>Criteria</th>
        <th scope="col">Distributor</th><th scope="col">Wellridge</th><th scope="col">Another option</th>
      </tr></thead>
      <tbody>
        <tr><th scope="row">Company needed</th><td>No</td><td>No</td><td>Yes</td></tr>
        <tr><th scope="row">Stock</th><td>Distributor</td><td><a href="/contact">Contact us</a></td><td>You</td></tr>
        <tr><th scope="row">Added criterion</th><td>One</td><td>Two</td><td>Three</td></tr>
      </tbody>
    </table>
  </div>
  <div class="services-actions"><a href="/contact">Contact us</a></div>`;

function initialise() {
  const { init } = modules.find(({ name }) => name === "servicesComparison");
  init(document);
}

afterEach(() => {
  document.documentElement.classList.remove("wf-design-mode");
  document.body.replaceChildren();
});

it("builds one card per option from the authored rows and preserves the original table and actions", () => {
  document.body.innerHTML = fixture;
  const table = document.querySelector("table");
  const actions = document.querySelector(".services-actions");

  initialise();
  initialise();

  const cards = document.querySelector(".services-comparison_cards");
  expect(document.querySelectorAll(".services-comparison_cards")).toHaveLength(1);
  expect(cards.previousElementSibling.hasAttribute("data-comparison-cards-ready")).toBe(true);
  expect(cards.previousElementSibling.querySelector("table")).toBe(table);
  expect(cards.nextElementSibling).toBe(actions);
  expect([...cards.querySelectorAll("h3")].map((heading) => heading.textContent))
    .toEqual(["Distributor", "Wellridge", "Another option"]);
  expect([...cards.lastElementChild.querySelectorAll("dt")].map((term) => term.textContent))
    .toEqual(["Company needed", "Stock", "Added criterion"]);
  expect([...cards.lastElementChild.querySelectorAll("dd")].map((value) => value.textContent))
    .toEqual(["Yes", "You", "Three"]);
  expect(cards.querySelector("dd a").getAttribute("href")).toBe("/contact");
});

it("leaves the scrollable table available when there is an incomplete or merged row", () => {
  document.body.innerHTML = fixture;
  document.querySelector("tbody td").colSpan = 2;

  initialise();

  expect(document.querySelector("table")).not.toBeNull();
  expect(document.querySelector("[data-comparison-cards-ready]")).toBeNull();
  expect(document.querySelector(".services-comparison_cards")).toBeNull();
});

it("leaves the authored table in Webflow Design mode", () => {
  document.documentElement.classList.add("wf-design-mode");
  document.body.innerHTML = fixture;

  initialise();

  expect(document.querySelector("table")).not.toBeNull();
  expect(document.querySelector(".services-comparison_cards")).toBeNull();
});
