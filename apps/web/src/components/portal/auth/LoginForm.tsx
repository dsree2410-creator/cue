"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ds/Button";
import { Checkbox } from "@/components/ds/Checkbox";
import { Input } from "@/components/ds/Input";
import { PasswordInput } from "@/components/ds/PasswordInput";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { signInAction, type SignInState } from "@/app/super-admin/(auth)/actions";
import styles from "./AuthForm.module.css";

const INITIAL_STATE: SignInState = {};

/** Ported from Cue Admin Portal.dc.html's `isLogin` card. */
export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signInAction, INITIAL_STATE);
  const [remember, setRemember] = useState(true);

  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.header}>
        <h1 className={styles.title}>Sign in</h1>
        <p className={styles.subtitle}>Release management for the Cue Android app.</p>
      </div>

      <input type="hidden" name="next" value={next} />

      <Input label="Work email" name="email" type="email" placeholder="you@cue.app" autoComplete="username" required />
      <PasswordInput label="Password" name="password" placeholder="••••••••" autoComplete="current-password" required />

      <div className={styles.row}>
        <Checkbox name="remember" label="Keep me signed in" checked={remember} onChange={setRemember} />
        <Link href="/super-admin/forgot-password" className={styles.linkButton}>
          Forgot password?
        </Link>
      </div>

      {state.error ? <StatusAlert tone="danger" title="Couldn't sign you in" detail={state.error} chevron={false} /> : null}

      <Button type="submit" tone="primary" size="md" fullWidth disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>

      <p className={styles.footNote}>
        Access is limited to invited Cue team members. Contact <a href="mailto:cue213133@gmail.com">cue213133@gmail.com</a> for an invite.
      </p>
    </form>
  );
}
