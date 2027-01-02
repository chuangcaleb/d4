import type { PrismEditor } from "prism-react-editor";
import {
  fuzzyFilter,
  registerCompletions,
  useAutoComplete,
  type Completion,
  type CompletionSource,
} from "prism-react-editor/autocomplete";
import { usePrismEditor } from "prism-react-editor/extensions";
import { useEffect } from "react";
import "./autosuggest.css";
import { suggest } from "./suggestions";
import { leaveKeysToComposition, repairListbox } from "./widget-fixes";

const MIN_ROOM_BELOW_PX = 160;

const suggestTimeline: CompletionSource = ({ pos, explicit }, { value }) => {
  const result = suggest(value, pos, explicit);
  return result && { ...result, options: rank(result.options, value.slice(result.from, pos)) };
};

registerCompletions(["toml"], { sources: [suggestTimeline] });

function rank(options: Completion[], query: string): Completion[] {
  return options.flatMap((option, index) => {
    const isEntry = option.icon === "interval" || option.icon === "point";
    const names = isEntry ? [option.label, option.detail ?? ""] : [option.label];
    const scores = names.flatMap((name) => fuzzyFilter(query, name)?.[0] ?? []);
    if (scores.length === 0) return [];
    // The widget sorts ties by name.
    return { ...option, boost: Math.max(...scores) - index / options.length };
  });
}

export function Autosuggest() {
  const [editor] = usePrismEditor();
  useAutoComplete(editor, {
    filter: (query, label) => [0, fuzzyFilter(query, label)?.[1] ?? []],
    get preferAbove() {
      return chooseSideAndLimitHeight(editor);
    },
  });
  useEffect(() => openAfterTyping(editor), [editor]);
  useEffect(() => leaveKeysToComposition(editor), [editor]);
  useEffect(() => repairListbox(editor), [editor]);
  return null;
}

/** The widget ignores opening punctuation and composed words. */
function openAfterTyping({ textarea, extensions }: PrismEditor) {
  if (!textarea) return;
  let timer: number | undefined;
  const open = (event: Event) => {
    const isInsert = event instanceof InputEvent && !/^(delete|history)/.test(event.inputType);
    if (!isInsert) return;
    clearTimeout(timer);
    // The widget has just closed the list. A timer would let the browser paint it closed.
    if (event.inputType === "insertCompositionText") return extensions.autoComplete?.startQuery();
    const before = textarea.value.slice(0, textarea.selectionStart);
    if (!/(= |["'.[])$/.test(before)) return;
    // Wait for the widget to close. A paste can send many events.
    timer = window.setTimeout(() => {
      if (document.activeElement === textarea) extensions.autoComplete?.startQuery();
    });
  };
  textarea.addEventListener("input", open);
  return () => {
    clearTimeout(timer);
    textarea.removeEventListener("input", open);
  };
}

/** The widget itself counts lines scrolled out of view as room. */
function chooseSideAndLimitHeight({
  container,
  extensions,
  lines,
  activeLine,
}: PrismEditor): boolean {
  extensions.cursor?.scrollIntoView();
  const line = lines?.[activeLine]?.getBoundingClientRect();
  if (!container || !line) return false;
  const paneTop = container.getBoundingClientRect().top;
  const { offsetTop: viewTop = 0, height: viewHeight = innerHeight } = visualViewport ?? {};
  const above = line.top - Math.max(paneTop, viewTop);
  const below = Math.min(paneTop + container.clientHeight, viewTop + viewHeight) - line.bottom;
  const opensAbove = below < MIN_ROOM_BELOW_PX && above > below;
  container.style.setProperty("--autosuggest-room", `${opensAbove ? above : below}px`);
  return opensAbove;
}
