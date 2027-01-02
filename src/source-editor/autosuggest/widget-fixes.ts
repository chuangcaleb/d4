/** App-side fixes for prism-react-editor. Its DOM is internal: re-check these on upgrade. */
import type { PrismEditor } from "prism-react-editor";

/**
 * While composing, Enter and the arrows choose characters, not suggestions. Safari ends composing
 * before the Enter that confirms a word, and marks that key 229. Capturing on the container runs
 * before the editor's and the widget's listeners on the textarea.
 */
export function leaveKeysToComposition({ container }: PrismEditor) {
  if (!container) return;
  const stop = (event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229) event.stopPropagation();
  };
  container.addEventListener("keydown", stop, { capture: true });
  return () => container.removeEventListener("keydown", stop, { capture: true });
}

/** The widget leaves its list unnamed, keeps empty rows in it, and counts positions from 0. */
export function repairListbox({ textarea }: PrismEditor) {
  if (!textarea) return;
  let list: Element | null = null;
  const repairRows = (changedRows: Iterable<Element>) => {
    for (const row of changedRows) {
      row.setAttribute("aria-posinset", `${Number(row.getAttribute("aria-posinset")) + 1}`);
    }
    const rows = [...(list?.children ?? [])];
    const count = Number(rows[0]?.getAttribute("aria-setsize"));
    rows.forEach((row, index) => row.toggleAttribute("hidden", index >= count));
    rowObserver.takeRecords();
  };
  const rowObserver = new MutationObserver((records) => {
    const targets = records.map(({ target }) => target);
    repairRows(new Set(targets.filter((target) => target instanceof Element)));
  });
  // The list can only be found once it has opened.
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
