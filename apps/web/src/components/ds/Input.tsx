import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./Input.module.css";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label?: string;
  hint?: string;
  error?: string;
  icon?: IconName;
  id?: string;
  /** Shown inside the field after the text, e.g. PasswordInput's eye button. */
  trailing?: ReactNode;
}

/** Ported from components/forms/Input.jsx. The focus ring is a plain
 * `:focus-within` CSS rule on the wrapper (Input.module.css) rather than
 * the prototype's onFocus/onBlur React state — same visual result, no
 * hydration-dependent state. */
export function Input({ label, hint, error, icon, id, className, trailing, ...rest }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = hint || error ? `${inputId}-d` : undefined;

  return (
    <div className={[styles.field, className ?? ""].filter(Boolean).join(" ")}>
      {label ? (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      ) : null}
      <div className={[styles.wrapper, error ? styles.hasError : ""].filter(Boolean).join(" ")}>
        {icon ? <Icon name={icon} size={20} color="var(--neutral-500)" /> : null}
        <input id={inputId} className={styles.input} aria-invalid={!!error} aria-describedby={descriptionId} {...rest} />
        {trailing}
      </div>
      {hint || error ? (
        <span id={descriptionId} className={[styles.description, error ? styles.hasError : ""].filter(Boolean).join(" ")}>
          {error || hint}
        </span>
      ) : null}
    </div>
  );
}
