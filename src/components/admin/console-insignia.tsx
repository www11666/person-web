import styles from "./console-insignia.module.css";

export function ConsoleInsignia() {
  return (
    <span
      aria-hidden="true"
      className={`${styles.mark} grid size-9 shrink-0 place-items-center rounded-lg text-primary`}
    >
      <svg width="26" height="26" viewBox="0 0 32 32" fill="currentColor" focusable="false">
        <path d="M3 13 19 4h9l-16 9 9 5-5 3z" />
        <path d="m29 19-16 9H4l16-9-9-5 5-3z" opacity=".68" />
      </svg>
    </span>
  );
}
