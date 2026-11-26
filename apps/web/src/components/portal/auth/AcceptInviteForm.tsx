"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ds/Button";
import { PasswordInput } from "@/components/ds/PasswordInput";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { acceptInviteAction, type AcceptInviteState } from "@/app/super-admin/(auth)/actions";
import styles from "./AuthForm.module.css";

const INITIAL_STATE: AcceptInviteState = {};

/** No design counterpart exists for this screen (W20/D5) — built in the
 * login card's own style rather than inventing new visual language. */
export function AcceptInviteForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(acceptInviteAction, INITIAL_STATE);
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
        <h1 className={styles.title}>Set up your account</h1>
        <p className={styles.subtitle}>You&rsquo;ve been invited to the Cue admin portal. Create a password to activate your account.</p>
      </div>

      <input type="hidden" name="token" value={token} />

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

      {state.error ? <StatusAlert tone="danger" title="Couldn't activate your account" detail={state.error} chevron={false} /> : null}

      <Button type="submit" tone="primary" size="md" fullWidth disabled={pending}>
        {pending ? "Activating…" : "Activate account"}
      </Button>

      <p className={styles.footNote}>This invite link is for you personally and can only be used once.</p>
    </form>
  );
}
