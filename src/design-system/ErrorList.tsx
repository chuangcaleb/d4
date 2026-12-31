import styles from "./ErrorList.module.css";

interface ErrorListProps {
  errors: { line?: number | undefined; text: string; onSelect: () => void }[];
  hint?: string | undefined;
}

export function ErrorList({ errors, hint }: ErrorListProps) {
  return (
    <div className={styles.errors}>
      <ul className={styles.list}>
        {errors.map(({ line, text, onSelect }, index) => (
          <li key={index}>
            <button type="button" className={styles.row} onClick={onSelect}>
              {line !== undefined && <span className={styles.line}>Line {line} ·</span>}
              <span>{text}</span>
            </button>
          </li>
        ))}
      </ul>
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
