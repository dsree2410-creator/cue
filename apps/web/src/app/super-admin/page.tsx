import { redirect } from "next/navigation";

/** Bare `/super-admin` has no content of its own — it hands off to the
 * dashboard, whose own layout (requirePortalSession) sends a signed-out
 * visitor on to /super-admin/login instead. */
export default function SuperAdminIndexPage() {
  redirect("/super-admin/dashboard");
}
