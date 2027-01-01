import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "./FitToSpace.module.css";

interface FitToSpaceProps {
  isFit: boolean;
  children: ReactNode;
}

/** Shrinks its content to its parent's size when `isFit`. The content keeps its layout. */
export function FitToSpace({ isFit, children }: FitToSpaceProps) {
  const space = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const outer = space.current;
    const inner = content.current;
    if (!isFit || !outer || !inner) return;
    const measure = () => {
      const isHidden = inner.offsetHeight === 0;
      if (isHidden) return;
      setScale(
        Math.min(1, outer.clientWidth / inner.offsetWidth, outer.clientHeight / inner.offsetHeight),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [isFit]);

  return (
    <div ref={space} className={isFit ? styles.fit : undefined}>
      <div ref={content} className={styles.content} style={isFit ? { scale } : {}}>
        {children}
      </div>
    </div>
  );
}
