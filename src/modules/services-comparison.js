const tableWrapperSelector = ".services-comparison_scroll:not([data-comparison-cards-ready])";

function readComparison(table) {
  if (table?.tHead?.rows.length !== 1 || table.querySelector("td [id]")) return;

  const [headingRow] = table.tHead.rows;
  const columnHeadings = [...headingRow.cells].slice(1).map((cell) => cell.textContent.trim());
  const bodyRows = [...table.tBodies].flatMap((body) => [...body.rows]);
  const columnCount = columnHeadings.length + 1;

  // Keep the table as the fallback if cells cannot be mapped one-to-one.
  if (!columnHeadings.length || columnHeadings.some((heading) => !heading) || !bodyRows.length ||
      [...headingRow.cells].some((cell) => cell.tagName !== "TH") ||
      bodyRows.some((row) => row.cells.length !== columnCount || row.cells[0].tagName !== "TH" ||
        !row.cells[0].textContent.trim()) ||
      [headingRow, ...bodyRows].some((row) => [...row.cells].some((cell) => cell.colSpan !== 1 || cell.rowSpan !== 1))) return;

  return { columnHeadings, bodyRows };
}

export function initServicesComparison(root = document) {
  const doc = root.ownerDocument ?? root;
  if (doc.documentElement?.classList.contains("wf-design-mode")) return;

  const wrappers = [...root.querySelectorAll(tableWrapperSelector)];
  if (root.matches?.(tableWrapperSelector)) wrappers.unshift(root);

  for (const wrapper of wrappers) {
    const comparison = readComparison(wrapper.querySelector("table"));
    if (!comparison) continue;

    const cards = doc.createElement("div");
    cards.className = "services-comparison_cards";
    // Only the mobile stylesheet opts into showing the generated view.
    cards.style.display = "var(--comparison-cards-display, none)";

    comparison.columnHeadings.forEach((label, column) => {
      const card = doc.createElement("div");
      card.className = "services-comparison_card";
      const heading = doc.createElement("h3");
      heading.textContent = label;
      const details = doc.createElement("dl");

      for (const row of comparison.bodyRows) {
        const pair = doc.createElement("div");
        const term = doc.createElement("dt");
        term.textContent = row.cells[0].textContent.trim();
        const value = doc.createElement("dd");
        value.append(...[...row.cells[column + 1].childNodes].map((node) => node.cloneNode(true)));
        pair.append(term, value);
        details.append(pair);
      }

      card.append(heading, details);
      cards.append(card);
    });

    wrapper.after(cards);
    wrapper.setAttribute("data-comparison-cards-ready", "");
  }
}
