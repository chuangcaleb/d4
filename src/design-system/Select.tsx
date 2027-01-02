import type { ReactNode } from "react";
import { Select as Base } from "@base-ui/react/select";
import { Button } from "./Button";
import popup from "./popup.module.css";
import styles from "./Select.module.css";

interface SelectProps<Option extends string> {
  label: string;
  options: readonly Option[];
  disabledOptions?: readonly Option[] | undefined;
  value: Option;
  onChange: (option: Option) => void;
  defaultOpen?: boolean;
  /** Goes inside a field with a visible label, for the caller to place. */
  hint?: ReactNode;
  modal?: boolean;
  hasVisibleLabel?: boolean;
}

export function Select<Option extends string>({
  label,
  options,
  disabledOptions = [],
  onChange,
  hasVisibleLabel = false,
  hint,
  ...rootProps
}: SelectProps<Option>) {
  const trigger = (
    <Base.Trigger
      render={<Button className={hasVisibleLabel ? styles.bordered : undefined} />}
      aria-label={hasVisibleLabel ? undefined : label}
    >
      <Base.Value />
      <Base.Icon>▾</Base.Icon>
    </Base.Trigger>
  );
  return (
    <Base.Root {...rootProps} onValueChange={(option) => option !== null && onChange(option)}>
      {hasVisibleLabel ? (
        <div className={styles.field}>
          <Base.Label>{label}</Base.Label>
          {trigger}
          {hint}
        </div>
      ) : (
        trigger
      )}
      <Base.Portal>
        <Base.Positioner
          className={popup.positioner}
          align="end"
          alignItemWithTrigger={false}
          collisionPadding={0}
        >
          <Base.Popup className={popup.popup}>
            {options.map((option) => (
              <Base.Item
                key={option}
                value={option}
                className={popup.item}
                disabled={disabledOptions.includes(option)}
                onClick={() => disabledOptions.includes(option) || onChange(option)}
              >
                <Base.ItemText>{option}</Base.ItemText>
                <Base.ItemIndicator className={styles.check}>✓</Base.ItemIndicator>
              </Base.Item>
            ))}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
