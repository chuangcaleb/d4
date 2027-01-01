import {
  fuzzyFilter,
  registerCompletions,
  useAutoComplete,
  type Completion,
  type CompletionFilter,
  type CompletionSource,
} from "prism-react-editor/autocomplete";
import "prism-react-editor/autocomplete.css";
import { usePrismEditor } from "prism-react-editor/extensions";
import { useEffect } from "react";
import "./autosuggest.css";
import { suggest, type Suggestion } from "./suggestions";

const completeTimeline: CompletionSource = ({ pos, explicit }, { value }) => {
  const suggestions = suggest(value, pos, explicit);
  if (!suggestions) return undefined;
  const { from, to, options } = suggestions;
  const query = value.slice(from, pos);
  return {
    from,
    to,
    options: options.flatMap((suggestion, index) => {
      const score = matchScore(query, suggestion);
      if (score === undefined) return [];
      // The widget orders by boost alone, and ties by name instead of in the order given.
      return toCompletion(suggestion, score - index / options.length);
    }),
  };
};

registerCompletions(["yaml"], { sources: [completeTimeline] });

function matchScore(query: string, { kind, text, detail }: Suggestion): number | undefined {
  const isEntry = kind === "interval" || kind === "point";
  const scores = [fuzzyFilter(query, text), isEntry ? fuzzyFilter(query, detail) : undefined];
  const matched = scores.flatMap((match) => match?.[0] ?? []);
  return matched.length > 0 ? Math.max(...matched) : undefined;
}

function toCompletion(
  { kind, text, detail, insert, cursorInInsert }: Suggestion,
  boost: number,
): Completion {
  return {
    label: text,
    detail,
    icon: kind,
    boost,
    ...(insert !== undefined && { insert }),
    ...(cursorInInsert !== undefined && { tabStops: [cursorInInsert] }),
  };
}

const highlightOnly: CompletionFilter = (query, text) => [0, fuzzyFilter(query, text)?.[1] ?? []];

export function Autosuggest() {
  const [editor] = usePrismEditor();
  useAutoComplete(editor, { filter: highlightOnly });

  useEffect(() => {
    const { textarea, extensions } = editor;
    if (!textarea) return;
    // The widget closes itself once an edit is done, so opening it must wait.
    const openSoon = () => setTimeout(() => extensions.autoComplete?.startQuery());

    const stopListening = editor.on("update", (value) => {
      const isOpen = textarea.hasAttribute("aria-controls");
      const accepted = isOpen && value.slice(0, textarea.selectionStart).endsWith(": ");
      if (accepted) openSoon();
    });
    // Phone keyboards compose each word, which the widget doesn't count as typing.
    const openWhileComposing = (event: Event) => {
      if (event instanceof InputEvent && event.inputType === "insertCompositionText") openSoon();
    };
    textarea.addEventListener("input", openWhileComposing);
    const stopRepairing = repairListbox(textarea);
    return () => {
      stopListening();
      textarea.removeEventListener("input", openWhileComposing);
      stopRepairing();
    };
  }, [editor]);

  return null;
}

/** The widget leaves its list unnamed, keeps empty rows in it, and counts positions from 0. */
function repairListbox(textarea: HTMLTextAreaElement): () => void {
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
