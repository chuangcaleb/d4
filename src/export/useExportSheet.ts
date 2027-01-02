import { useCallback, useState } from "react";
import { measure } from "./drawExport";

/** Reads from the rendered sheet what the form says about it. */
export function useExportSheet() {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [collapsedCount, setCollapsedCount] = useState(0);

  const ref = useCallback((sheet: HTMLDivElement | null) => {
    if (!sheet) return;
    const read = () => {
      const next = measure(sheet);
      setSize((size) => (size?.width === next.width && size.height === next.height ? size : next));
      setCollapsedCount(sheet.querySelectorAll("[data-collapsed]").length);
    };
    const resizes = new ResizeObserver(read);
    resizes.observe(sheet, { box: "border-box" });
    const changes = new MutationObserver(read);
    changes.observe(sheet, { subtree: true, childList: true, attributeFilter: ["data-collapsed"] });
    setElement(sheet);
    return () => {
      resizes.disconnect();
      changes.disconnect();
      setElement(null);
      setSize(undefined);
      setCollapsedCount(0);
    };
  }, []);

  return { ref, element, size, collapsedCount };
}
