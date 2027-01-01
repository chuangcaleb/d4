import type { ComponentProps } from "react";
import styles from "./LinkButton.module.css";

/** An action inside content. */
export function LinkButton(props: Omit<ComponentProps<"button">, "className">) {
  return <button type="button" {...props} className={styles.link} />;
}

/** Looks like a LinkButton, and opens and closes the `<details>` around it. */
export function LinkSummary(props: Omit<ComponentProps<"summary">, "className">) {
  return <summary {...props} className={`${styles.link} ${styles.summary}`} />;
}
