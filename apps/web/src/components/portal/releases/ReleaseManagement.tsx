"use client";

import { useState, useTransition } from "react";
import { downloadLinkFor, formatBytes, formatDate, formatDateTime } from "@cue/shared";
import { Badge } from "@/components/ds/Badge";
import { Icon } from "@/components/ds/Icon";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { ConfirmDialog } from "@/components/portal/ConfirmDialog";
import type { ReleaseListRow } from "@/lib/api";
import { setReleaseArchivedAction } from "@/app/super-admin/(portal)/releases/actions";
import { RELEASE_STATUS_LABEL, RELEASE_STATUS_TONE } from "./releaseStatus";
import styles from "./ReleaseManagement.module.css";

interface PendingArchive {
  row: ReleaseListRow;
  archived: boolean;
  nextLiveVersionName: string | null;
}

/** Ported from Cue Admin Portal.dc.html's "Release history" table + its
 * "Release details" panel below it — the two share row-selection state
 * (`state.selected` in the prototype), so both live in one client
 * component. Archive/Restore is only rendered for a Super admin (D4/W11 —
 * the server enforces the same rule regardless via
 * adminApi.setReleaseArchived's own requireActiveSuperAdmin() check). */
export function ReleaseManagement({ rows, canArchive }: { rows: ReleaseListRow[]; canArchive: boolean }) {
  const [selectedId, setSelectedId] = useState<string | null>(rows[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingArchive | null>(null);
  const [actionError, setActionError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const selected = rows.find((r) => r.id === selectedId) ?? rows[0] ?? null;

  async function copyLink(row: ReleaseListRow) {
    const link = downloadLinkFor(row.version_name, row.version_code);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(row.id);
      setTimeout(() => setCopiedId((current) => (current === row.id ? null : current)), 2000);
    } catch {
      // Clipboard access can be denied (permissions, non-secure context);
      // the button's own label just never flips to "Copied!" — the link
      // is still visible in the details panel below to copy by hand.
    }
  }

  function requestArchiveToggle(row: ReleaseListRow, archived: boolean) {
    setActionError(undefined);
    if (archived && row.display_status === "live") {
      const nextLive = rows
        .filter((r) => r.id !== row.id && r.state === "published")
        .sort((a, b) => b.version_code - a.version_code)[0];
      setPending({ row, archived, nextLiveVersionName: nextLive?.version_name ?? null });
      return;
    }
    runArchiveToggle(row.id, archived);
  }

  function runArchiveToggle(releaseId: string, archived: boolean) {
    startTransition(async () => {
      const result = await setReleaseArchivedAction(releaseId, archived);
      setActionError(result.error);
      // On success, close the confirm dialog (if one was open). On
      // failure, leave it open so the error renders inside it instead of
      // a separate banner appearing behind a still-open dialog.
      if (!result.error) setPending(null);
    });
  }

  return (
    <div className={styles.wrap}>
      {actionError && !pending ? <StatusAlert tone="danger" title="Couldn't update this release" detail={actionError} chevron={false} /> : null}
      <div className={styles.card}>
        <div className={styles.head}>
          <h2 className={styles.title}>Release history</h2>
          <span className={styles.subtitle}>Select a row to see details</span>
        </div>
        {rows.length === 0 ? (
          <p className={styles.empty}>No releases have been created yet.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Version name</th>
                  <th scope="col">Release notes</th>
                  <th scope="col">Size</th>
                  <th scope="col">Published</th>
                  <th scope="col">Download link</th>
                  {canArchive ? <th scope="col">Action</th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isSelected = row.id === selected?.id;
                  const archived = row.state === "archived";
                  return (
                    <tr
                      key={row.id}
                      className={[styles.row, isSelected ? styles.rowSelected : ""].filter(Boolean).join(" ")}
                      onClick={() => setSelectedId(row.id)}
                      aria-current={isSelected ? "true" : undefined}
                    >
                      <td>{row.version_code}</td>
                      <td className={styles.versionName}>{row.version_name}</td>
                      <td className={styles.notes}>{row.release_notes}</td>
                      <td>{row.apk_size_bytes ? formatBytes(row.apk_size_bytes) : "—"}</td>
                      <td>{row.published_at ? formatDateTime(row.published_at) : "—"}</td>
                      <td>
                        <button
                          type="button"
                          className={styles.linkButton}
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyLink(row);
                          }}
                        >
                          <Icon name="copy" size={16} color="currentColor" />
                          {copiedId === row.id ? "Copied!" : "Copy link"}
                        </button>
                      </td>
                      {canArchive ? (
                        <td>
                          {row.state === "draft" ? null : (
                            <button
                              type="button"
                              className={styles.archiveButton}
                              disabled={isPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                requestArchiveToggle(row, !archived);
                              }}
                            >
                              <Icon name="archive" size={16} color="currentColor" />
                              {archived ? "Restore" : "Archive"}
                            </button>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected ? (
        <div className={styles.card}>
          <div className={styles.detailsBody}>
            <div className={styles.detailsHead}>
              <h2 className={styles.title}>Release details</h2>
              <Badge tone={RELEASE_STATUS_TONE[selected.display_status]}>{RELEASE_STATUS_LABEL[selected.display_status]}</Badge>
            </div>
            <div className={styles.detailsGrid}>
              <div className={styles.detailsField}>
                <span className={styles.detailsLabel}>Version</span>
                <span className={styles.detailsValue}>{selected.version_name}</span>
              </div>
              <div className={styles.detailsField}>
                <span className={styles.detailsLabel}>Version code</span>
                <span className={styles.detailsValue}>{selected.version_code}</span>
              </div>
              <div className={styles.detailsField}>
                <span className={styles.detailsLabel}>Release date</span>
                <span className={styles.detailsValue}>{selected.published_at ? formatDate(selected.published_at) : "Not yet published"}</span>
              </div>
              <div className={styles.detailsField}>
                <span className={styles.detailsLabel}>APK size</span>
                <span className={styles.detailsValue}>{selected.apk_size_bytes ? formatBytes(selected.apk_size_bytes) : "—"}</span>
              </div>
            </div>
            <div className={styles.detailsField}>
              <span className={styles.detailsLabel}>Release notes</span>
              <p className={styles.detailsNotes}>{selected.release_notes}</p>
            </div>
            <div className={styles.detailsField}>
              <span className={styles.detailsLabel}>Download link</span>
              <code className={styles.detailsLink}>{downloadLinkFor(selected.version_name, selected.version_code)}</code>
            </div>
          </div>
        </div>
      ) : null}

      {pending ? (
        <ConfirmDialog
          title="Archive the Live release?"
          tone="danger"
          busy={isPending}
          error={actionError}
          message={
            pending.nextLiveVersionName
              ? `Version ${pending.row.version_name} is currently Live. Archiving it makes version ${pending.nextLiveVersionName} Live instead. Users who already installed ${pending.row.version_name} stay on it — Android can't roll an installed app back to an older version.`
              : `Version ${pending.row.version_name} is currently Live and there is no other published release to take its place. Archiving it leaves no Live release until a new one is published.`
          }
          confirmLabel="Archive release"
          onConfirm={() => runArchiveToggle(pending.row.id, pending.archived)}
          onCancel={() => {
            setPending(null);
            setActionError(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
