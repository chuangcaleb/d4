import { Select as Base } from "@base-ui/react/select";
import { Button } from "./Button";
import popup from "./popup.module.css";
import styles from "./Select.module.css";

interface SelectProps<Option extends string> {
  label: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
  /** As a form field, with its label above it. */
  showsLabel?: boolean;
  defaultOpen?: boolean;
  modal?: boolean;
}

export function Select<Option extends string>({
  label,
  options,
  onChange,
  showsLabel = false,
  ...rootProps
}: SelectProps<Option>) {
  const select = (
    <Base.Root {...rootProps} onValueChange={(option) => option !== null && onChange(option)}>
      <Base.Trigger render={<Button />} aria-label={label}>
        <Base.Value />
        <Base.Icon>▾</Base.Icon>
      </Base.Trigger>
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
                onClick={() => onChange(option)}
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
  if (!showsLabel) return select;
  return (
    <div className={styles.field}>
      {/* The trigger already carries the label as its name. */}
      <span aria-hidden="true">{label}</span>
      {select}
    </div>
  );
}
