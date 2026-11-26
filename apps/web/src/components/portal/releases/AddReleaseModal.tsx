"use client";

import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { apkFileNameFor } from "@cue/shared";
import { Button } from "@/components/ds/Button";
import { IconButton } from "@/components/ds/IconButton";
import { Icon } from "@/components/ds/Icon";
import { Input } from "@/components/ds/Input";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { Switch } from "@/components/ds/Switch";
import {
  createReleaseDraftAction,
  discardDraftAction,
  publishReleaseAction,
  reissueUploadUrlAction,
} from "@/app/super-admin/(portal)/releases/actions";
import { uploadApkDirectly } from "./uploadApkDirectly";
import styles from "./AddReleaseModal.module.css";

type Phase = "idle" | "creating" | "uploading" | "publishing" | "upload-failed" | "publish-failed";

/** Ported from Cue Admin Portal.dc.html's "Add new release" modal (§7.4).
 * Phase 4 (A4): real production behavior — create the draft, then the
 * BROWSER uploads the APK directly to the presigned URL (uploadApkDirectly),
 * then publish. This server never touches the file's bytes. Task 44's
 * single-Server-Action version (file riding along as FormData) was an
 * explicit mock-era workaround and must not ship (see
 * releases/actions.ts's own comment). The design's own modal has no
 * progress bar, but a real multi-step upload with a real 200MB file
 * benefits from one — added as plain text within the existing dropzone
 * (W11's pattern: new states built from existing design-system
 * primitives, not invented visual language), not a new component. */
export function AddReleaseModal({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [mandatory, setMandatory] = useState(true);
  const [stuckDraft, setStuckDraft] = useState<{ id: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const pending = phase === "creating" || phase === "uploading" || phase === "publishing";

  useEffect(() => {
    dialogRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !pending) onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, pending]);

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files;
    if (dropped.length > 0 && fileInputRef.current) {
      fileInputRef.current.files = dropped;
      setFile(dropped[0]);
    }
  }

  async function runUploadAndPublish(uploadUrl: string, releaseId: string, apkFile: File) {
    setPhase("uploading");
    setProgress({ sent: 0, total: apkFile.size });
    abortRef.current = new AbortController();
    try {
      await uploadApkDirectly(uploadUrl, apkFile, (sent, total) => setProgress({ sent, total }), abortRef.current.signal);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Try again.");
      setPhase("upload-failed");
      setStuckDraft({ id: releaseId });
      return;
    }

    setPhase("publishing");
    const publishResult = await publishReleaseAction(releaseId);
    if (publishResult.error) {
      setError(publishResult.error);
      setPhase("publish-failed");
      setStuckDraft({ id: releaseId });
      return;
    }
    onClose();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Choose an APK file to upload.");
      return;
    }
    setError(null);
    setPhase("creating");

    const formEl = e.currentTarget;
    const versionName = (formEl.elements.namedItem("versionName") as HTMLInputElement).value;
    const versionCode = Number((formEl.elements.namedItem("versionCode") as HTMLInputElement).value);
    const releaseNotes = (formEl.elements.namedItem("releaseNotes") as HTMLTextAreaElement).value;

    const draftResult = await createReleaseDraftAction({
      versionName,
      versionCode,
      releaseNotes,
      isMandatory: mandatory,
      // The standard name, not whatever the uploaded file is called (EAS
      // names it application-<build id>.apk): the website's /android/<file>
      // link and the downloaded file's name both use cue-<version>-<code>.apk.
      apkFileName: apkFileNameFor(versionName, versionCode),
      apkSizeBytes: file.size,
    });
    if (draftResult.error || !draftResult.release || !draftResult.uploadUrl) {
      setError(draftResult.error ?? "Could not start this release. Try again.");
      setPhase("idle");
      return;
    }

    await runUploadAndPublish(draftResult.uploadUrl, draftResult.release.id, file);
  }

  async function handleRetryUpload() {
    if (!stuckDraft || !file) return;
    setError(null);
    const reissued = await reissueUploadUrlAction(stuckDraft.id, file.size);
    if (reissued.error || !reissued.uploadUrl) {
      setError(reissued.error ?? "Could not resume this upload. Try discarding and starting over.");
      return;
    }
    await runUploadAndPublish(reissued.uploadUrl, stuckDraft.id, file);
  }

  async function handleRetryPublish() {
    if (!stuckDraft) return;
    setError(null);
    setPhase("publishing");
    const publishResult = await publishReleaseAction(stuckDraft.id);
    if (publishResult.error) {
      setError(publishResult.error);
      setPhase("publish-failed");
      return;
    }
    onClose();
  }

  async function handleDiscard() {
    if (!stuckDraft) return;
    await discardDraftAction(stuckDraft.id);
    setStuckDraft(null);
    setPhase("idle");
    setError(null);
    setProgress(null);
    setFile(null);
  }

  function handleCancel() {
    abortRef.current?.abort();
    onClose();
  }

  const percent = progress && progress.total > 0 ? Math.round((progress.sent / progress.total) * 100) : null;

  return (
    <div className={styles.backdrop}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Add new release" tabIndex={-1} className={styles.dialog}>
        <form onSubmit={handleSubmit}>
          <div className={styles.head}>
            <h2 className={styles.title}>Add new release</h2>
            <IconButton icon="x" label="Close" tone="plain" size="sm" onClick={onClose} disabled={pending} />
          </div>
          <div className={styles.body}>
            <div className={styles.row}>
              <Input label="Version name" name="versionName" placeholder="2.5.0" required pattern="\d+\.\d+\.\d+" disabled={pending || !!stuckDraft} />
              <Input label="Version code" name="versionCode" type="number" placeholder="250" required min={1} disabled={pending || !!stuckDraft} />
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
                {file ? <p className={styles.dropzoneFile}>{file.name}</p> : <p className={styles.dropzoneText}>Drop the signed APK here, or choose a file</p>}
                {phase === "uploading" && percent !== null ? (
                  <p className={styles.dropzoneText} role="status">
                    Uploading… {percent}%
                  </p>
                ) : null}
                {phase === "creating" ? <p className={styles.dropzoneText}>Starting…</p> : null}
                {phase === "publishing" ? <p className={styles.dropzoneText}>Publishing…</p> : null}
                <Button type="button" tone="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={pending || !!stuckDraft}>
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
                  disabled={pending || !!stuckDraft}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>

            <div className={styles.textareaField}>
              <label htmlFor="release-notes" className={styles.textareaLabel}>
                Release notes
              </label>
              <textarea id="release-notes" name="releaseNotes" rows={4} placeholder="What changed in this build?" required disabled={pending || !!stuckDraft} className={styles.textarea} />
            </div>

            <div className={styles.switchWrap}>
              <Switch
                name="isMandatory"
                label="Mandatory update"
                description="Users must install this build before continuing."
                checked={mandatory}
                onChange={setMandatory}
                disabled={pending || !!stuckDraft}
              />
            </div>

            {error ? (
              <StatusAlert
                tone="danger"
                title={phase === "upload-failed" ? "Upload didn't finish" : phase === "publish-failed" ? "Couldn't publish this release" : "Couldn't publish this release"}
                detail={error}
                chevron={false}
              />
            ) : null}
          </div>
          <div className={styles.footer}>
            {stuckDraft ? (
              <>
                <Button type="button" tone="ghost" size="sm" onClick={handleDiscard}>
                  Discard draft
                </Button>
                {phase === "upload-failed" ? (
                  <Button type="button" tone="primary" size="sm" onClick={handleRetryUpload}>
                    Retry upload
                  </Button>
                ) : (
                  <Button type="button" tone="primary" size="sm" onClick={handleRetryPublish}>
                    Retry publish
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button type="button" tone="ghost" size="sm" onClick={handleCancel} disabled={phase === "creating" || phase === "publishing"}>
                  Cancel
                </Button>
                <Button type="submit" tone="primary" size="sm" disabled={pending}>
                  {phase === "creating" ? "Starting…" : phase === "uploading" ? "Uploading…" : phase === "publishing" ? "Publishing…" : "Publish release"}
                </Button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
