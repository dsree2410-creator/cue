import type { Metadata } from "next";
import { LoginForm } from "@/components/portal/auth/LoginForm";
import { StatusAlert } from "@/components/ds/StatusAlert";

export const metadata: Metadata = {
  title: "Sign in — Cue Super Admin",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; reset?: string; invite?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = params.next && params.next.startsWith("/super-admin/") ? params.next : "/super-admin/dashboard";

  return (
    <>
      {params.reset === "success" ? <StatusAlert tone="safe" title="Password updated" detail="Sign in with your new password." chevron={false} /> : null}
      {params.invite === "accepted" ? <StatusAlert tone="safe" title="Account activated" detail="Sign in to get started." chevron={false} /> : null}
      {params.error === "inactive" ? (
        <StatusAlert tone="danger" title="This account can't sign in" detail="It's suspended or no longer an admin. Contact a super admin." chevron={false} />
      ) : null}
      <LoginForm next={next} />
    </>
  );
}
