"use client";

import { useActionState, useEffect, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ds/Button";
import { IconButton } from "@/components/ds/IconButton";
import { Icon } from "@/components/ds/Icon";
import { Input } from "@/components/ds/Input";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { Switch } from "@/components/ds/Switch";
import { createAndPublishReleaseAction, type CreateReleaseState } from "@/app/super-admin/(portal)/releases/actions";
import styles from "./AddReleaseModal.module.css";

const INITIAL_STATE: CreateReleaseState = {};

/** Ported from Cue Admin Portal.dc.html's "Add new release" modal (§7.4).
 * No progress bar — the design's own modal doesn't have one, and the
 * whole create-draft/upload/publish sequence runs as a single Server
 * Action (see actions.ts's own comment on why), so there's no
 * intermediate progress to report back to the client anyway. */
export function AddReleaseModal({ onClose }: { onClose: () => void }) {
  const [state, formAction, pending] = useActionState(createAndPublishReleaseAction, INITIAL_STATE);
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [mandatory, setMandatory] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files;
    if (dropped.length > 0 && fileInputRef.current) {
      fileInputRef.current.files = dropped;
      setFileName(dropped[0].name);
    }
  }

  return (
    <div className={styles.backdrop}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Add new release" tabIndex={-1} className={styles.dialog}>
        <form action={formAction}>
          <div className={styles.head}>
            <h2 className={styles.title}>Add new release</h2>
            <IconButton icon="x" label="Close" tone="plain" size="sm" onClick={onClose} disabled={pending} />
          </div>
          <div className={styles.body}>
            <div className={styles.row}>
              <Input label="Version name" name="versionName" placeholder="2.5.0" required pattern="\d+\.\d+\.\d+" />
              <Input label="Version code" name="versionCode" type="number" placeholder="250" required min={1} />
            </div>

            <div className={styles.fileSection}>
              <span className={styles.fileLabel}>APK file</span>
              <div
                className={[styles.dropzone, dragActive ? styles.dropzoneActive : ""].filter(Boolean).join(" ")}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
              >
                <Icon name="upload-cloud" size={28} color="var(--cue-teal)" />
                {fileName ? (
                  <p className={styles.dropzoneFile}>{fileName}</p>
                ) : (
                  <p className={styles.dropzoneText}>Drop the signed APK here, or choose a file</p>
                )}
                <Button type="button" tone="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  Choose file
                </Button>
                <p className={styles.dropzoneHint}>.apk · up to 200 MB</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  name="apk"
                  accept=".apk"
                  className={styles.hiddenInput}
                  aria-label="APK file"
                  onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
                />
              </div>
            </div>

            <div className={styles.textareaField}>
              <label htmlFor="release-notes" className={styles.textareaLabel}>
                Release notes
              </label>
              <textarea id="release-notes" name="releaseNotes" rows={4} placeholder="What changed in this build?" required className={styles.textarea} />
            </div>

            <div className={styles.switchWrap}>
              <Switch
                name="isMandatory"
                label="Mandatory update"
                description="Users must install this build before continuing."
                checked={mandatory}
                onChange={setMandatory}
              />
            </div>

            {state.error ? <StatusAlert tone="danger" title="Couldn't publish this release" detail={state.error} chevron={false} /> : null}
          </div>
          <div className={styles.footer}>
            <Button type="button" tone="ghost" size="sm" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" tone="primary" size="sm" disabled={pending}>
              {pending ? "Publishing…" : "Publish release"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
