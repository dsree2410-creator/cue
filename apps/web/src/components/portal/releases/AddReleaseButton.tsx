"use client";

import { useState } from "react";
import { Button } from "@/components/ds/Button";
import { AddReleaseModal } from "./AddReleaseModal";

/** The Release management page's primary header action (§7.4). Self-
 * contained (owns its own open/close state) so PortalHeader — a plain
 * server-rendered component — can slot it in as a prop without needing to
 * share state across the server/client boundary. */
export function AddReleaseButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button tone="primary" size="sm" icon="upload" onClick={() => setOpen(true)}>
        Add new release
      </Button>
      {open ? <AddReleaseModal onClose={() => setOpen(false)} /> : null}
    </>
  );
}
