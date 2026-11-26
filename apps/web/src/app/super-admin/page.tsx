import { redirect } from "next/navigation";

// Per request, like the rest of the portal (nonce CSP in middleware.ts).
export const dynamic = "force-dynamic";

/** Bare `/super-admin` has no content of its own — it hands off to the
 * dashboard, whose own layout (requirePortalSession) sends a signed-out
 * visitor on to /super-admin/login instead. */
export default function SuperAdminIndexPage() {
  redirect("/super-admin/dashboard");
}
