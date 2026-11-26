import type { Metadata } from "next";
import Link from "next/link";
import { AcceptInviteForm } from "@/components/portal/auth/AcceptInviteForm";
import { StatusAlert } from "@/components/ds/StatusAlert";
import styles from "@/components/portal/auth/AuthForm.module.css";

export const metadata: Metadata = {
  title: "Activate your account — Cue Super Admin",
};

interface AcceptInvitePageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function AcceptInvitePage({ searchParams }: AcceptInvitePageProps) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className={styles.form}>
        <div className={styles.header}>
          <h1 className={styles.title}>This link is invalid</h1>
          <p className={styles.subtitle}>Invite links expire after 7 days. Ask a super admin to resend your invite.</p>
        </div>
        <StatusAlert tone="danger" title="Missing invite token" detail="This link is missing the information it needs." chevron={false} />
        <Link href="/super-admin/login" className={styles.linkButton}>
          Back to sign in
        </Link>
      </div>
    );
  }

  return <AcceptInviteForm token={token} />;
}
