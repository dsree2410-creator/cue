"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ds/Button";
import { PasswordInput } from "@/components/ds/PasswordInput";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { resetPasswordAction, type ResetPasswordState } from "@/app/super-admin/(auth)/actions";
import styles from "./AuthForm.module.css";

const INITIAL_STATE: ResetPasswordState = {};

/** No design counterpart exists for this screen (W20/D5) — built in the
 * login card's own style rather than inventing new visual language. Phase
 * 4 (A3): no token field anymore — the page that renders this already
 * proved a valid recovery session exists (see reset-password/page.tsx),
 * and resetPasswordAction acts on that session's own cookies. */
export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(resetPasswordAction, INITIAL_STATE);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [mismatch, setMismatch] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    if (password !== confirm) {
      e.preventDefault();
      setMismatch(true);
    } else {
      setMismatch(false);
    }
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.header}>
        <h1 className={styles.title}>Choose a new password</h1>
        <p className={styles.subtitle}>Set a new password for your Cue admin account.</p>
      </div>

      <PasswordInput
        label="New password"
        name="password"
        placeholder="At least 8 characters"
        hint="8+ characters with a capital letter, a lowercase letter and a number."
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <PasswordInput
        label="Confirm new password"
        placeholder="Type it again"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={mismatch ? "Passwords don't match." : undefined}
        required
      />

      {state.error ? <StatusAlert tone="danger" title="Couldn't save your password" detail={state.error} chevron={false} /> : null}

      <Button type="submit" tone="primary" size="md" fullWidth disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
