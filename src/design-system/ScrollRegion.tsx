import type { ReactNode } from "react";
import "./styles/base.css";
import "./styles/variables.css";
import styles from "./ScrollRegion.module.css";

interface ScrollRegionProps {
  label: string;
  className?: string | undefined;
  children: ReactNode;
}

/** A named area that scrolls when its content doesn't fit. */
export function ScrollRegion({ label, className, children }: ScrollRegionProps) {
  const classes = [styles.region, className].join(" ").trim();
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Safari's keyboard can't scroll it without focus.
    <section aria-label={label} tabIndex={0} className={classes}>
      {children}
    </section>
  );
}
