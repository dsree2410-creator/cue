import type { Metadata } from "next";
import Link from "next/link";
import { authApi } from "@/lib/api";
import { ResetPasswordForm } from "@/components/portal/auth/ResetPasswordForm";
import { StatusAlert } from "@/components/ds/StatusAlert";
import styles from "@/components/portal/auth/AuthForm.module.css";

export const metadata: Metadata = {
  title: "Reset your password — Cue Super Admin",
};

/** Phase 4 (A3): real Supabase Auth's recovery link is exchanged for a
 * session by reset-password/confirm's Route Handler BEFORE this page ever
 * renders (a plain page render cannot write the cookies that exchange
 * needs — see that route's own comment). So the real proof this is a
 * legitimate reset isn't a `?token=` query param this app invented
 * (Phase 3's mock-era design) — it's simply "is there a signed-in
 * identity right now", which only a valid, unexpired recovery link could
 * have produced. */
export default async function ResetPasswordPage() {
  const identity = await authApi.getUser();

  if (!identity) {
    return (
      <div className={styles.form}>
        <div className={styles.header}>
          <h1 className={styles.title}>This link is invalid</h1>
          <p className={styles.subtitle}>Reset links expire after 30 minutes. Request a new one to continue.</p>
        </div>
        <StatusAlert tone="danger" title="Missing or expired reset link" detail="This link is missing the information it needs, or has already been used." chevron={false} />
        <Link href="/super-admin/forgot-password" className={styles.linkButton}>
          Request a new reset link
        </Link>
      </div>
    );
  }

  return <ResetPasswordForm />;
}
