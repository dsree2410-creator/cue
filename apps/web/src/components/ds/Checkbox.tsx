import type { InputHTMLAttributes } from "react";
import { Icon } from "./Icon";
import styles from "./Checkbox.module.css";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label: string;
  description?: string;
}

/** Ported from components/forms/Checkbox.jsx. The checkmark box is a
 * sibling of the (visually hidden but still focusable/keyboard-operable)
 * real checkbox input, styled via :checked/:focus-visible rather than JS
 * state, so the 3px amber focus ring the design mandates (handoff §10)
 * shows up for keyboard users automatically. */
export function Checkbox({ checked = false, onChange, label, description, disabled, className, ...rest }: CheckboxProps) {
  return (
    <label className={[styles.label, className ?? ""].filter(Boolean).join(" ")}>
      <input type="checkbox" className={styles.input} checked={checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} {...rest} />
      <span aria-hidden="true" className={styles.box}>
        {checked ? <Icon name="check" size={18} color="#fff" /> : null}
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{label}</span>
        {description ? <span className={styles.description}>{description}</span> : null}
      </span>
    </label>
  );
}
