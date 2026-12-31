import type { ReactNode, Ref } from "react";
import { Button } from "./Button";
import styles from "./ErrorMessage.module.css";

interface ErrorMessageProps {
  children: string;
  ref?: Ref<HTMLPreElement>;
}

export function ErrorMessage({ children, ref }: ErrorMessageProps) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Safari's keyboard can't scroll it without focus.
    <pre ref={ref} role="alert" tabIndex={0} className={styles.message}>
      {children}
    </pre>
  );
}

interface GoToErrorBannerProps {
  children: ReactNode;
  actionLabel: string;
  onAction: () => void;
}

export function GoToErrorBanner({ children, actionLabel, onAction }: GoToErrorBannerProps) {
  return (
    <div role="alert" className={styles.warning}>
      <span>{children}</span>
      <Button onClick={onAction}>{actionLabel}</Button>
    </div>
  );
}
