import type { InputHTMLAttributes } from "react";
import styles from "./Switch.module.css";

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label: string;
  description?: string;
}

/** Ported from components/forms/Switch.jsx. */
export function Switch({ checked = false, onChange, label, description, disabled, className, ...rest }: SwitchProps) {
  return (
    <label className={[styles.label, className ?? ""].filter(Boolean).join(" ")}>
      <span className={styles.text}>
        <span className={styles.title}>{label}</span>
        {description ? <span className={styles.description}>{description}</span> : null}
      </span>
      <input type="checkbox" role="switch" className={styles.input} checked={checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} {...rest} />
      <span aria-hidden="true" className={styles.track}>
        <span className={styles.thumb} />
      </span>
    </label>
  );
}
