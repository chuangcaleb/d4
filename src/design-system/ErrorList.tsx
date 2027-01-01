import styles from "./ErrorList.module.css";

interface ErrorListProps {
  errors: { line?: number | undefined; text: string; onSelect: () => void }[];
}

export function ErrorList({ errors }: ErrorListProps) {
  return (
    <div className={styles.errors}>
      <ul className={styles.list}>
        {errors.map(({ line, text, onSelect }, index) => (
          <li key={index}>
            <button type="button" className={styles.row} onClick={onSelect}>
              {line !== undefined && <span className={styles.line}>Line {line} · </span>}
              {text}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
