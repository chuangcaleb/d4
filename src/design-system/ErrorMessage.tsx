import type { ReactNode, Ref } from "react";
import { Button } from "./Button";
import styles from "./ErrorMessage.module.css";

interface ErrorMessageProps {
  children: string;
  ref?: Ref<HTMLPreElement>;
}

/** An error in full. */
export function ErrorMessage({ children, ref }: ErrorMessageProps) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The keyboard can only scroll it once focused.
    <pre ref={ref} role="alert" tabIndex={0} className={styles.message}>
      {children}
    </pre>
  );
}

interface ErrorWarningProps {
  children: ReactNode;
  /** The text of the button that leads to the full error. */
  actionLabel: string;
  onAction: () => void;
}

/** A short stand-in for an error that shows in full elsewhere. */
export function ErrorWarning({ children, actionLabel, onAction }: ErrorWarningProps) {
  return (
    <div role="alert" className={styles.warning}>
      <span>{children}</span>
      <Button onClick={onAction}>{actionLabel}</Button>
    </div>
  );
}
