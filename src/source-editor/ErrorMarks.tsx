import type { PrismEditor } from "prism-react-editor";
import { usePrismEditor } from "prism-react-editor/extensions";
// oxlint-disable-next-line no-restricted-imports -- The Prism editor lives outside React.
import { Fragment, useEffect, useRef, useState } from "react";
import { ErrorPopover } from "../design-system/error/ErrorPopover";
import { followEdit, markErrors, type Mark } from "./markedSource";
import type { ParseState } from "../timeline/parseState";

const CLOSE_DELAY_MS = 150;

export function ErrorMarks({ parsed }: { parsed: ParseState }) {
  const [editor] = usePrismEditor();
  const [{ source, marks }, setMarked] = useState(() => markErrors(parsed.source, parsed.errors));
  const [markedParse, setMarkedParse] = useState(parsed);
  const overlay = useRef<HTMLDivElement>(null);
  const dismissed = useRef<Element>(undefined);
  const closeTimer = useRef<number>(undefined);
  const [hovered, setHovered] = useState<{ element: Element; texts: string[] }>();

  if (parsed !== markedParse) {
    setMarkedParse(parsed);
    setMarked(markErrors(parsed.source, parsed.errors));
    setHovered(undefined);
  }

  useEffect(
    () =>
      editor.on("update", (value) => {
        setMarked((previous) => followEdit(previous, value));
        setHovered(undefined);
      }),
    [editor],
  );

  useEffect(() => numberLinesInRed(editor, source, marks), [editor, source, marks]);

  const keepOpen = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = undefined;
  };
  const closeSoon = () => {
    closeTimer.current ??= window.setTimeout(() => {
      closeTimer.current = undefined;
      setHovered(undefined);
    }, CLOSE_DELAY_MS);
  };

  useEffect(() => {
    const { container } = editor;
    if (!container) return;
    const hover = ({ pointerType, clientX, clientY }: PointerEvent) => {
      if (pointerType !== "mouse") return;
      const elements = [...(overlay.current?.querySelectorAll("span") ?? [])];
      const index = elements.findIndex((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
      });
      const element = elements[index];
      const mark = marks[index];
      if (!element || !mark) {
        dismissed.current = undefined;
        return closeSoon();
      }
      if (element === dismissed.current) return;
      keepOpen();
      setHovered((previous) =>
        previous?.element === element ? previous : { element, texts: mark.texts },
      );
    };
    container.addEventListener("pointermove", hover);
    container.addEventListener("pointerleave", closeSoon);
    return () => {
      container.removeEventListener("pointermove", hover);
      container.removeEventListener("pointerleave", closeSoon);
    };
  }, [editor, marks]);

  return (
    <>
      <div ref={overlay} className="error-marks" aria-hidden="true">
        {marks.map(({ start, end }, index) => (
          <Fragment key={index}>
            {source.slice(marks[index - 1]?.end ?? 0, start)}
            <span data-start={start}>{source.slice(start, end) || " "}</span>
          </Fragment>
        ))}
      </div>
      {hovered && (
        <ErrorPopover
          anchor={hovered.element}
          onClose={() => {
            dismissed.current = hovered.element;
            setHovered(undefined);
          }}
          onPointerMove={keepOpen}
          onPointerLeave={closeSoon}
        >
          {hovered.texts.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </ErrorPopover>
      )}
    </>
  );
}

function numberLinesInRed({ lines }: PrismEditor, source: string, marks: Mark[]) {
  const marked = marks.map(({ start }) => lines?.[source.slice(0, start).split("\n").length]);
  for (const line of marked) line?.setAttribute("data-error", "");
  return () => {
    for (const line of marked) line?.removeAttribute("data-error");
  };
}
