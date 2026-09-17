import { NextResponse } from "next/server";
import { formatDate, formatRelativeDay } from "@cue/shared";
import { ApiError, adminApi, authApi } from "@/lib/api";
import { getSessionUserId } from "@/lib/session";
import { toCsv } from "@/lib/csv";

const CSV_HEADERS = ["Name", "Email", "App version", "Joined", "Last active"];

/** W16 — server-side CSV, Super admin only, audited (adminApi.exportAppUsers
 * itself calls requireActiveSuperAdmin() and writes the audit row).
 *
 * A route handler, not a Server Action — triggering a real browser file
 * download (Content-Disposition: attachment) needs a GET response, and
 * Server Actions don't hand back a raw HTTP response reason. Route
 * handlers don't render through their segment's layout.tsx the way pages
 * do, so this can't rely on (portal)/layout.tsx's requirePortalSession()
 * gate — it re-does that same cookie verification inline instead. */
export async function GET(): Promise<NextResponse> {
  const userId = await getSessionUserId();
  if (!userId) return new NextResponse(null, { status: 401 });

  const identity = await authApi.restoreSession(userId);
  if (!identity) return new NextResponse(null, { status: 401 });

  let rows;
  try {
    rows = await adminApi.exportAppUsers();
  } catch (err) {
    if (err instanceof ApiError) return new NextResponse(err.message, { status: err.status });
    throw err;
  }

  const csv = toCsv(
    CSV_HEADERS,
    rows.map((row) => [row.full_name, row.email, row.last_app_version_name ?? "—", formatDate(row.joined_at), formatRelativeDay(row.last_active_at)]),
  );

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cue-app-users-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
