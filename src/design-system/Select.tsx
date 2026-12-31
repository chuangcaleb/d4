import { Select as Base } from "@base-ui/react/select";
import { Button } from "./Button";
import popup from "./popup.module.css";
import styles from "./Select.module.css";

interface SelectProps<Option extends string> {
  label: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
  /** Called on every pick, even of the current option. */
  onPick?: () => void;
  defaultOpen?: boolean;
  modal?: boolean;
}

export function Select<Option extends string>({
  label,
  options,
  onChange,
  onPick,
  ...rootProps
}: SelectProps<Option>) {
  return (
    <Base.Root
      {...rootProps}
      onOpenChange={(_open, { reason }) => {
        if (reason === "item-press") onPick?.();
      }}
      onValueChange={(option) => option !== null && onChange(option)}
    >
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
