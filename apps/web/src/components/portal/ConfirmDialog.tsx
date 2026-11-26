"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ds/Button";
import { IconButton } from "@/components/ds/IconButton";
import styles from "./ConfirmDialog.module.css";

export interface ConfirmDialogProps {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A minimal, hand-built accessible confirmation modal — reused by W12
 * (archiving the current Live release) and W13 (suspending an admin),
 * neither of which needs anything the design bundle's own modal chrome
 * (admin-invite/add-release forms) doesn't already establish the visual
 * language for. Escape closes it and focus returns to the trigger; the
 * dialog itself is focused on open so keyboard/screen-reader users land
 * somewhere sensible immediately. */
export function ConfirmDialog({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", tone = "primary", busy, error, onConfirm, onCancel }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div className={styles.backdrop}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={styles.dialog}>
        <div className={styles.head}>
          <h2 className={styles.title}>{title}</h2>
          <IconButton icon="x" label="Cancel" tone="plain" size="sm" onClick={onCancel} disabled={busy} />
        </div>
        <div className={styles.body}>
          <p className={styles.message}>{message}</p>
          {error ? <p className={styles.error}>{error}</p> : null}
        </div>
        <div className={styles.footer}>
          <Button tone="ghost" size="sm" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button tone={tone === "danger" ? "danger" : "primary"} size="sm" onClick={onConfirm} disabled={busy}>
            {busy ? "Working…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
