import type { ComponentProps, ReactNode } from "react";
import "../styles/base.css";
import "../styles/font.css";
import "../styles/variables.css";
import styles from "./Button.module.css";

export function Button({ className, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" {...props} className={[styles.button, className].join(" ").trim()} />
  );
}

export function PrimaryButton(props: Omit<ComponentProps<"button">, "className">) {
  return <button type="button" {...props} className={`${styles.button} ${styles.primary}`} />;
}

/** A page's main action, as a link to where it happens. */
export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={`${styles.button} ${styles.primary} ${styles.large}`}>
      {children}
    </a>
  );
}
