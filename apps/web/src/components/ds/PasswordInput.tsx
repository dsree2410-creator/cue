"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { Input, type InputProps } from "./Input";
import styles from "./Input.module.css";

/** A password field with an eye button that shows or hides what's typed
 * (2026-11-26, owner's request). The button says what it will do
 * ("Show password" / "Hide password") for screen readers, and is a plain
 * button so it never submits the form. */
export function PasswordInput(props: Omit<InputProps, "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button
          type="button"
          className={styles.reveal}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          <Icon name={visible ? "eye-off" : "eye"} size={20} />
        </button>
      }
    />
  );
}
