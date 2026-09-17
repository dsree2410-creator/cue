"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ds/Button";
import { Input } from "@/components/ds/Input";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { forgotPasswordAction, type ForgotPasswordState } from "@/app/super-admin/(auth)/actions";
import styles from "./AuthForm.module.css";

const INITIAL_STATE: ForgotPasswordState = { sent: false };

/** Ported from Cue Admin Portal.dc.html's `isForgot` card. */
export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, INITIAL_STATE);
  const router = useRouter();

  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.header}>
        <h1 className={styles.title}>Reset your password</h1>
        <p className={styles.subtitle}>Enter your work email and we will send a reset link. The link expires in 30 minutes.</p>
      </div>

      <Input label="Work email" name="email" type="email" placeholder="you@cue.app" autoComplete="username" required />

      {state.sent ? <StatusAlert tone="safe" title="Reset link sent" detail="Check your inbox." chevron={false} /> : null}
      {state.error ? <StatusAlert tone="danger" title="Couldn't send the reset link" detail={state.error} chevron={false} /> : null}

      <Button type="submit" tone="primary" size="md" fullWidth disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <Button type="button" tone="ghost" size="md" fullWidth icon="arrow-left" onClick={() => router.push("/super-admin/login")}>
        Back to sign in
      </Button>
    </form>
  );
}
