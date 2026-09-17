import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/portal/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset your password — Cue Super Admin",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
