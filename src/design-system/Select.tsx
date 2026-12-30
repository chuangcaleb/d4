import { Select as Base } from "@base-ui/react/select";
import { Button } from "./Button";
import popup from "./popup.module.css";
import styles from "./Select.module.css";

interface SelectProps<Option extends string> {
  /** Names the control for screen readers. The button itself shows only the current option. */
  label: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
  defaultOpen?: boolean;
  /** Set to false to leave the rest of the page usable while open. */
  modal?: boolean;
}

/** A button that shows the current option and opens a list to choose another. */
export function Select<Option extends string>({
  label,
  options,
  onChange,
  ...rootProps
}: SelectProps<Option>) {
  return (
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
              <Base.Item key={option} value={option} className={popup.item}>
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
