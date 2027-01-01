import {
  fuzzyFilter,
  registerCompletions,
  useAutoComplete,
  type Completion,
  type CompletionFilter,
  type CompletionSource,
} from "prism-react-editor/autocomplete";
import "prism-react-editor/autocomplete.css";
import type { PrismEditor } from "prism-react-editor";
import { usePrismEditor } from "prism-react-editor/extensions";
import { useEffect } from "react";
import "./autosuggest.css";
import { suggest, type Suggestion } from "./suggestions";

const ENOUGH_ROOM_PX = 160;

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
  const names = isEntry ? [text, detail] : [text];
  const scores = names.flatMap((name) => fuzzyFilter(query, name)?.[0] ?? []);
  return scores.length > 0 ? Math.max(...scores) : undefined;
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
  useAutoComplete(editor, {
    filter: highlightOnly,
    // The widget reads this each time it opens.
    get preferAbove() {
      return fitToVisibleRoom(editor);
    },
  });

  useEffect(() => {
    const { container, textarea, extensions } = editor;
    if (!container || !textarea) return;
    // The widget closes itself once an edit is done, so opening it must wait.
    // One timer, because WebKit sends an event for each line of a paste.
    let openTimer: number | undefined;
    const openSoon = (explicit = false) => {
      clearTimeout(openTimer);
      openTimer = window.setTimeout(() => extensions.autoComplete?.startQuery(explicit));
    };

    let previousLength = editor.value.length;
    const stopListening = editor.on("update", (value) => {
      const before = value.slice(0, textarea.selectionStart);
      const startedLine = value.length > previousLength && /\n +$/.test(before);
      previousLength = value.length;
      const isOpen = textarea.hasAttribute("aria-controls");
      const accepted = isOpen && /:( |\n +)$/.test(before);
      if (accepted || startedLine) openSoon(accepted);
    });
    // Phone keyboards compose each word, which the widget doesn't count as typing.
    const openWhileComposing = (event: Event) => {
      if (event instanceof InputEvent && event.inputType === "insertCompositionText") openSoon();
    };
    textarea.addEventListener("input", openWhileComposing);
    // While composing, Enter and the arrows choose characters, not suggestions.
    // Safari ends composing before the Enter that confirms a word, and marks that key 229.
    const leaveKeysToComposition = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) event.stopPropagation();
    };
    container.addEventListener("keydown", leaveKeysToComposition, { capture: true });
    const stopRepairing = repairListbox(textarea);
    return () => {
      clearTimeout(openTimer);
      stopListening();
      textarea.removeEventListener("input", openWhileComposing);
      container.removeEventListener("keydown", leaveKeysToComposition, { capture: true });
      stopRepairing();
    };
  }, [editor]);

  return null;
}

/** The widget counts lines scrolled out of view as room. Returns whether to open above. */
function fitToVisibleRoom({ container, extensions, lines }: PrismEditor): boolean {
  extensions.cursor?.scrollIntoView();
  const cursor = extensions.cursor?.getPosition();
  const text = lines?.[0];
  if (!container || !cursor || !text) return false;
  const pane = container.getBoundingClientRect();
  // Smaller than the page while a phone's keyboard is open.
  const { offsetTop = 0, height = innerHeight } = visualViewport ?? {};
  const cursorTop = text.getBoundingClientRect().top + cursor.top;
  const above = cursorTop - Math.max(pane.top, offsetTop);
  const below =
    Math.min(pane.top + container.clientHeight, offsetTop + height) - cursorTop - cursor.height;
  const opensAbove = below < ENOUGH_ROOM_PX && above > below;
  container.style.setProperty("--autosuggest-room", `${opensAbove ? above : below}px`);
  return opensAbove;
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
