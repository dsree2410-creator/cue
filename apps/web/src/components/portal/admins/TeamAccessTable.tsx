"use client";

import { useState, useTransition } from "react";
import { formatRelativeDay } from "@cue/shared";
import { Badge, type BadgeTone } from "@/components/ds/Badge";
import { StatusAlert } from "@/components/ds/StatusAlert";
import { ConfirmDialog } from "@/components/portal/ConfirmDialog";
import { initialsFor } from "@/lib/initials";
import type { AdminRole, OpenInvite, TeamMember } from "@/lib/api";
import { resendInviteAction, updateMemberAction } from "@/app/super-admin/(portal)/admins/actions";
import styles from "./TeamAccessTable.module.css";

type Status = "active" | "suspended" | "invited";

interface TeamRow {
  key: string;
  fullName: string;
  email: string;
  role: AdminRole;
  status: Status;
  lastActiveAt: string | null;
  memberUserId?: string;
  inviteId?: string;
}

const ROLE_LABEL: Record<AdminRole, string> = { admin: "Admin", super_admin: "Super admin" };
const ROLE_TONE: Record<AdminRole, BadgeTone> = { admin: "teal", super_admin: "navy" };
const STATUS_LABEL: Record<Status, string> = { active: "Active", suspended: "Suspended", invited: "Invited" };
const STATUS_TONE: Record<Status, BadgeTone> = { active: "safe", suspended: "danger", invited: "warning" };

function buildRows(members: TeamMember[], invites: OpenInvite[]): TeamRow[] {
  return [
    ...members.map((m): TeamRow => ({
      key: `member-${m.user_id}`,
      fullName: m.full_name,
      email: m.email,
      role: m.role,
      status: m.status,
      lastActiveAt: m.last_active_at,
      memberUserId: m.user_id,
    })),
    ...invites.map((i): TeamRow => ({
      key: `invite-${i.id}`,
      fullName: i.full_name,
      email: i.email,
      role: i.role,
      status: "invited",
      lastActiveAt: null,
      inviteId: i.id,
    })),
  ];
}

/** Ported from Cue Admin Portal.dc.html's "Team access" table. Suspend
 * requires confirmation naming the person (W13 — it signs them out
 * immediately); Restore and Resend need none. Invited users can't be
 * suspended (they aren't admin_members yet — D5), and the row for the
 * currently signed-in admin never renders a Suspend action (the server
 * rejects a super admin acting on their own row regardless, but offering
 * a button that always fails is bad UX, not a security control). */
export function TeamAccessTable({
  members,
  invites,
  currentUserId,
  canManage,
}: {
  members: TeamMember[];
  invites: OpenInvite[];
  currentUserId: string | undefined;
  canManage: boolean;
}) {
  const rows = buildRows(members, invites);
  const [resentId, setResentId] = useState<string | null>(null);
  const [pendingSuspend, setPendingSuspend] = useState<TeamRow | null>(null);
  const [actionError, setActionError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  function handleResend(inviteId: string) {
    setActionError(undefined);
    startTransition(async () => {
      const result = await resendInviteAction(inviteId);
      if (result.error) {
        setActionError(result.error);
        return;
      }
      setResentId(inviteId);
      setTimeout(() => setResentId((current) => (current === inviteId ? null : current)), 1600);
    });
  }

  function handleRestore(userId: string) {
    setActionError(undefined);
    startTransition(async () => {
      const result = await updateMemberAction(userId, "restore");
      if (result.error) setActionError(result.error);
    });
  }

  function handleConfirmSuspend() {
    if (!pendingSuspend?.memberUserId) return;
    startTransition(async () => {
      const result = await updateMemberAction(pendingSuspend.memberUserId!, "suspend");
      if (result.error) {
        setActionError(result.error);
        return;
      }
      setPendingSuspend(null);
    });
  }

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <h2 className={styles.title}>Team access</h2>
        <span className={styles.subtitle}>Only super admins can change roles</span>
      </div>

      {actionError && !pendingSuspend ? <StatusAlert tone="danger" title="Couldn't update this admin" detail={actionError} chevron={false} /> : null}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Role</th>
              <th scope="col">Last active</th>
              <th scope="col">Status</th>
              {canManage ? <th scope="col">Action</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isSelf = row.memberUserId !== undefined && row.memberUserId === currentUserId;
              return (
                <tr key={row.key}>
                  <td>
                    <span className={styles.nameCell}>
                      <span className={styles.avatar} aria-hidden="true">
                        {initialsFor(row.fullName)}
                      </span>
                      <span className={styles.name}>{row.fullName}</span>
                    </span>
                  </td>
                  <td>{row.email}</td>
                  <td>
                    <Badge tone={ROLE_TONE[row.role]}>{ROLE_LABEL[row.role]}</Badge>
                  </td>
                  <td>{formatRelativeDay(row.lastActiveAt)}</td>
                  <td>
                    <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Badge>
                  </td>
                  {canManage ? (
                    <td>
                      {row.status === "invited" && row.inviteId ? (
                        <button type="button" className={styles.actionButton} disabled={isPending} onClick={() => handleResend(row.inviteId!)}>
                          {resentId === row.inviteId ? "Invite resent" : "Resend invite"}
                        </button>
                      ) : row.status === "suspended" && row.memberUserId ? (
                        <button type="button" className={styles.actionButton} disabled={isPending} onClick={() => handleRestore(row.memberUserId!)}>
                          Restore access
                        </button>
                      ) : row.status === "active" && row.memberUserId && !isSelf ? (
                        <button type="button" className={[styles.actionButton, styles.actionDanger].join(" ")} disabled={isPending} onClick={() => setPendingSuspend(row)}>
                          Suspend
                        </button>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pendingSuspend ? (
        <ConfirmDialog
          title="Suspend this admin?"
          tone="danger"
          busy={isPending}
          error={actionError}
          message={`${pendingSuspend.fullName} will be signed out immediately and won't be able to sign back in until you restore their access.`}
          confirmLabel="Suspend admin"
          onConfirm={handleConfirmSuspend}
          onCancel={() => {
            setPendingSuspend(null);
            setActionError(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
