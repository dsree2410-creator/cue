"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ds/Button";
import { Input } from "@/components/ds/Input";
import { StatusAlert } from "@/components/ds/StatusAlert";
import {
  forgotPasswordAction,
  verifyRecoveryCodeAction,
  type ForgotPasswordState,
  type VerifyRecoveryCodeState,
} from "@/app/super-admin/(auth)/actions";
import styles from "./AuthForm.module.css";

const INITIAL_STATE: ForgotPasswordState = { sent: false };
const INITIAL_CODE_STATE: VerifyRecoveryCodeState = {};

/** Ported from Cue Admin Portal.dc.html's `isForgot` card.
 *
 * 2026-11-26: two steps. Supabase's reset email carries a 6-digit code
 * (the same email the app's users get), so after sending, the card asks
 * for that code; a correct code continues to the "new password" page.
 * A reset link, if the email has one, still works on its own. */
export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, INITIAL_STATE);
  const [codeState, codeAction, verifying] = useActionState(verifyRecoveryCodeAction, INITIAL_CODE_STATE);
  const [email, setEmail] = useState("");
  const [askAgain, setAskAgain] = useState(false);
  const router = useRouter();

  if (state.sent && !askAgain) {
    return (
      <form action={codeAction} className={styles.form}>
        <div className={styles.header}>
          <h1 className={styles.title}>Enter your code</h1>
          <p className={styles.subtitle}>
            We sent a code to {email || "your email"}. Enter it below to choose a new password. The code expires in 30 minutes.
          </p>
        </div>

        <input type="hidden" name="email" value={email} />
        <Input
          label="Code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,12}"
          maxLength={12}
          placeholder="123456"
          required
          autoFocus
        />

        {codeState.error ? <StatusAlert tone="danger" title="That didn't work" detail={codeState.error} chevron={false} /> : null}

        <Button type="submit" tone="primary" size="md" fullWidth disabled={verifying}>
          {verifying ? "Checking…" : "Continue"}
        </Button>
        <Button type="button" tone="ghost" size="md" fullWidth onClick={() => setAskAgain(true)}>
          Send a new code
        </Button>
      </form>
    );
  }

  return (
    <form action={(fd) => { setAskAgain(false); formAction(fd); }} className={styles.form}>
      <div className={styles.header}>
        <h1 className={styles.title}>Reset your password</h1>
        <p className={styles.subtitle}>Enter your work email and we will send you a code to reset your password.</p>
      </div>

      <Input
        label="Work email"
        name="email"
        type="email"
        placeholder="you@cue.app"
        autoComplete="username"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      {state.error ? <StatusAlert tone="danger" title="Couldn't send the code" detail={state.error} chevron={false} /> : null}

      <Button type="submit" tone="primary" size="md" fullWidth disabled={pending}>
        {pending ? "Sending…" : "Send code"}
      </Button>
      <Button type="button" tone="ghost" size="md" fullWidth icon="arrow-left" onClick={() => router.push("/super-admin/login")}>
        Back to sign in
      </Button>
    </form>
  );
}
