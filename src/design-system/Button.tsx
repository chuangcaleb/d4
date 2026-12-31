import type { ComponentProps } from "react";
import "./base.css";
import "./font.css";
import "./variables.css";
import styles from "./Button.module.css";

export function Button({ className, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" {...props} className={[styles.button, className].join(" ").trim()} />
  );
}
