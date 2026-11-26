"use client";

import { useState } from "react";
import { Button } from "@/components/ds/Button";
import { InviteAdminModal } from "./InviteAdminModal";

/** The Admins page's primary header action — Super admin only (D4), so
 * the page never renders this for a plain Admin. Self-contained, same
 * pattern as AddReleaseButton. */
export function InviteAdminButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button tone="primary" size="sm" icon="user-plus" onClick={() => setOpen(true)}>
        Invite admin
      </Button>
      {open ? <InviteAdminModal onClose={() => setOpen(false)} /> : null}
    </>
  );
}
