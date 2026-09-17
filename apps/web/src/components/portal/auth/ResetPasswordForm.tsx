"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ds/Button";
import { Input } from "@/components/ds/Input";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { resetPasswordAction, type ResetPasswordState } from "@/app/super-admin/(auth)/actions";
import styles from "./AuthForm.module.css";

const INITIAL_STATE: ResetPasswordState = {};

/** No design counterpart exists for this screen (W20/D5) — built in the
 * login card's own style rather than inventing new visual language. */
export function ResetPasswordForm({ token }: { token: string }) {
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

      <input type="hidden" name="token" value={token} />

      <Input
        label="New password"
        name="password"
        type="password"
        placeholder="At least 8 characters"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <Input
        label="Confirm new password"
        type="password"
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
