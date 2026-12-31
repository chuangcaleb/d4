import type { ComponentProps } from "react";
import styles from "./LinkButton.module.css";

/** An action inside content. */
export function LinkButton(props: Omit<ComponentProps<"button">, "className">) {
  return <button type="button" {...props} className={styles.link} />;
}
