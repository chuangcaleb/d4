import type { ReactNode } from "react";
import styles from "./FitToSpace.module.css";

interface FitToSpaceProps {
  isFit: boolean;
  isCentered?: boolean;
  children: ReactNode;
}

export function FitToSpace({ isFit, isCentered = false, children }: FitToSpaceProps) {
  return (
    <div className={isFit ? `${styles.fit} ${isCentered ? styles.centered : ""}` : undefined}>
      <div ref={isFit ? keepFitting : null} className={styles.content}>
        {children}
      </div>
    </div>
  );
}

function keepFitting(content: HTMLElement | null) {
  if (!content?.parentElement) return;
  const space = content.parentElement;
  // iOS can keep the old scroll offset once nothing overflows: https://webkit.org/b/228898
  space.parentElement?.scrollTo(0, 0);
  const observer = new ResizeObserver(() => {
    const scale = Math.min(
      1,
      space.clientWidth / content.offsetWidth,
      space.clientHeight / content.offsetHeight,
    );
    content.style.scale = String(scale);
  });
  observer.observe(space);
  observer.observe(content);
  return () => {
    observer.disconnect();
    content.style.scale = "";
  };
}
