import { useEffect, useState } from "react";
import { measure } from "./drawExport";

export function useSheetSize(sheet: HTMLElement | null) {
  const [size, setSize] = useState<{ width: number; height: number }>();
  useEffect(() => {
    if (!sheet) return;
    const observer = new ResizeObserver(() => setSize(measure(sheet)));
    observer.observe(sheet, { box: "border-box" });
    return () => {
      observer.disconnect();
      setSize(undefined);
    };
  }, [sheet]);
  return size;
}
