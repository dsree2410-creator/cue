"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ds/Button";
import { IconButton } from "@/components/ds/IconButton";
import { Input } from "@/components/ds/Input";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { Switch } from "@/components/ds/Switch";
import { createInviteAction, type InviteAdminState } from "@/app/super-admin/(portal)/admins/actions";
import styles from "./InviteAdminModal.module.css";

const INITIAL_STATE: InviteAdminState = {};

/** Ported from Cue Admin Portal.dc.html's "Invite an admin" modal. */
export function InviteAdminModal({ onClose }: { onClose: () => void }) {
  const [state, formAction, pending] = useActionState(createInviteAction, INITIAL_STATE);
  const [role, setRole] = useState<"admin" | "super_admin">("admin");
  const [sendNow, setSendNow] = useState(true);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.success) onClose();
  }, [state.success, onClose]);

  useEffect(() => {
    dialogRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className={styles.backdrop}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Invite an admin" tabIndex={-1} className={styles.dialog}>
        <form action={formAction}>
          <div className={styles.head}>
            <h2 className={styles.title}>Invite an admin</h2>
            <IconButton icon="x" label="Close" tone="plain" size="sm" onClick={onClose} disabled={pending} />
          </div>
          <div className={styles.body}>
            <Input label="Full name" name="fullName" placeholder="Nadia Perera" required />
            <Input label="Work email" name="email" type="email" placeholder="nadia@cue.app" required />

            <input type="hidden" name="role" value={role} />
            <div className={styles.roleField}>
              <span className={styles.roleLabel}>Role</span>
              <button
                type="button"
                className={[styles.roleCard, role === "admin" ? styles.roleCardActive : ""].filter(Boolean).join(" ")}
                aria-pressed={role === "admin"}
                onClick={() => setRole("admin")}
              >
                <span className={styles.roleCardText}>
                  <span className={styles.roleCardTitle}>Admin</span>
                  <span className={styles.roleCardDescription}>Upload and publish releases.</span>
                </span>
              </button>
              <button
                type="button"
                className={[styles.roleCard, role === "super_admin" ? styles.roleCardActive : ""].filter(Boolean).join(" ")}
                aria-pressed={role === "super_admin"}
                onClick={() => setRole("super_admin")}
              >
                <span className={styles.roleCardText}>
                  <span className={styles.roleCardTitle}>Super admin</span>
                  <span className={styles.roleCardDescription}>Publish releases, archive builds, and manage admins.</span>
                </span>
              </button>
            </div>

            <div className={styles.switchWrap}>
              <Switch
                name="sendInviteNow"
                label="Send invite email now"
                description="Otherwise the account is created and stays pending."
                checked={sendNow}
                onChange={setSendNow}
              />
            </div>

            {state.error ? <StatusAlert tone="danger" title="Couldn't send this invite" detail={state.error} chevron={false} /> : null}
          </div>
          <div className={styles.footer}>
            <Button type="button" tone="ghost" size="sm" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" tone="primary" size="sm" disabled={pending}>
              {pending ? "Sending…" : "Send invite"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
