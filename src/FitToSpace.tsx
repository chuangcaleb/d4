import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "./FitToSpace.module.css";

interface FitToSpaceProps {
  isFit: boolean;
  children: ReactNode;
}

export function FitToSpace({ isFit, children }: FitToSpaceProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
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
    <div ref={outerRef} className={isFit ? styles.fit : undefined}>
      <div ref={innerRef} className={styles.content} style={isFit ? { scale } : {}}>
        {children}
      </div>
    </div>
  );
}
