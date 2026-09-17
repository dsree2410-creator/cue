import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/portal/auth/ResetPasswordForm";
import { StatusAlert } from "@/components/ds/StatusAlert";
import styles from "@/components/portal/auth/AuthForm.module.css";

export const metadata: Metadata = {
  title: "Reset your password — Cue Super Admin",
};

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className={styles.form}>
        <div className={styles.header}>
          <h1 className={styles.title}>This link is invalid</h1>
          <p className={styles.subtitle}>Reset links expire after 30 minutes. Request a new one to continue.</p>
        </div>
        <StatusAlert tone="danger" title="Missing reset token" detail="This link is missing the information it needs." chevron={false} />
        <Link href="/super-admin/forgot-password" className={styles.linkButton}>
          Request a new reset link
        </Link>
      </div>
    );
  }

  return <ResetPasswordForm token={token} />;
}
