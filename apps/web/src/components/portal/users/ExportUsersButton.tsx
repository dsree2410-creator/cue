"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ds/Button";

const RESET_DELAY_MS = 1800;

/** D4: Super admin only (the page never renders this for a plain Admin —
 * see page.tsx). Triggers a real browser download of
 * /super-admin/users/export (a route handler, not this action) by
 * navigating a hidden iframe rather than the page itself, so the SPA
 * never unloads. Label flips to "List exported" for 1.8s per the handoff
 * (§4.3), matching the same pattern as the Admins page's "Resend invite". */
export function ExportUsersButton() {
  const [exported, setExported] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleExport() {
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.src = "/super-admin/users/export";
    document.body.appendChild(iframe);
    setTimeout(() => iframe.remove(), 5000);

    setExported(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setExported(false), RESET_DELAY_MS);
  }

  return (
    <Button tone="primary" size="sm" icon="download" onClick={handleExport}>
      {exported ? "List exported" : "Export user list"}
    </Button>
  );
}
