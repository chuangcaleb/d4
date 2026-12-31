import type { ComponentProps } from "react";
import styles from "./LinkButton.module.css";

/** An action inside content. */
export function LinkButton(props: ComponentProps<"button">) {
  return <button type="button" {...props} className={styles.link} />;
}
