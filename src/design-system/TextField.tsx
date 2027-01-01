import { useId, type ComponentProps } from "react";
import "./base.css";
import "./font.css";
import "./variables.css";
import styles from "./TextField.module.css";

interface TextFieldProps extends Omit<ComponentProps<"input">, "className" | "id"> {
  label: string;
  /** Fixed text after the field, such as a unit. */
  suffix: string;
}

export function TextField({ label, suffix, ...props }: TextFieldProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.row}>
        <input {...props} id={id} aria-describedby={`${id}-suffix`} className={styles.input} />
        <span id={`${id}-suffix`}>{suffix}</span>
      </div>
    </div>
  );
}
