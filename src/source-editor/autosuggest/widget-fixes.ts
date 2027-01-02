/** prism-react-editor keeps its DOM internal: re-check these fixes on upgrade. */
import type { PrismEditor } from "prism-react-editor";

/** While composing, Enter and arrows pick characters. Safari marks the confirming Enter 229.
 * Textarea listeners run too late, so capture on the container. */
export function leaveKeysToComposition({ container }: PrismEditor) {
  if (!container) return;
  const stop = (event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229) event.stopPropagation();
  };
  container.addEventListener("keydown", stop, { capture: true });
  return () => container.removeEventListener("keydown", stop, { capture: true });
}

/** The widget leaves its list unnamed, keeps unused rows and counts positions from 0. */
export function repairListbox({ textarea }: PrismEditor) {
  if (!textarea) return;
  let list: Element | null = null;
  const repairRows = (changedRows: Iterable<Element>) => {
    for (const row of changedRows) {
      row.setAttribute("aria-posinset", `${Number(row.getAttribute("aria-posinset")) + 1}`);
    }
    const rows = [...(list?.children ?? [])];
    const count = Number(rows[0]?.getAttribute("aria-setsize"));
    rows.forEach((row, index) => {
      if (row instanceof HTMLElement) row.style.display = index < count ? "" : "none";
    });
    rowObserver.takeRecords();
  };
  const rowObserver = new MutationObserver((records) => {
    const targets = records.map(({ target }) => target);
    repairRows(new Set(targets.filter((target) => target instanceof Element)));
  });
  // The widget links the textarea to its list only on opening.
  const openObserver = new MutationObserver(() => {
    list = document.getElementById(textarea.getAttribute("aria-controls") ?? "");
    if (!list) return;
    openObserver.disconnect();
    list.setAttribute("aria-label", "Suggestions");
    repairRows(list.querySelectorAll("[aria-posinset]"));
    rowObserver.observe(list, { attributeFilter: ["aria-posinset"], subtree: true });
  });
  openObserver.observe(textarea, { attributeFilter: ["aria-controls"] });
  return () => {
    openObserver.disconnect();
    rowObserver.disconnect();
  };
}
