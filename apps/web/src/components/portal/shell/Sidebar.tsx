"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Icon, type IconName } from "@/components/ds/Icon";
import { IconButton } from "@/components/ds/IconButton";
import { signOutAction } from "@/app/super-admin/(auth)/actions";
import { initialsFor } from "@/lib/initials";
import type { AdminSession } from "@/lib/api";
import cueMark from "../../../../public/images/cue-mark.png";
import styles from "./Sidebar.module.css";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

export const PORTAL_NAV_ITEMS: NavItem[] = [
  { href: "/super-admin/dashboard", label: "Dashboard", icon: "layout-dashboard" },
  { href: "/super-admin/recent-releases", label: "Recent releases", icon: "clock" },
  { href: "/super-admin/releases", label: "Release management", icon: "package" },
  { href: "/super-admin/users", label: "App users", icon: "contact" },
  { href: "/super-admin/admins", label: "Admins", icon: "users" },
];

const ROLE_LABEL: Record<AdminSession["role"], string> = {
  super_admin: "Super admin",
  admin: "Admin",
};

/** Ported from Cue Admin Portal.dc.html's `isApp` sidebar, minus the
 * prototype's outer 1440px-max-width bordered/rounded frame (see the
 * master prompt's "Prototype chrome is not product UI") — this fills the
 * real viewport height instead. */
export function Sidebar({ admin }: { admin: AdminSession }) {
  const pathname = usePathname();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <Image src={cueMark} alt="" width={32} height={32} />
        <span className={styles.brandText}>
          <span className={styles.brandName}>Cue</span>
          <span className={styles.brandRole}>Super admin</span>
        </span>
      </div>

      <nav aria-label="Sections" className={styles.nav}>
        {PORTAL_NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={[styles.navLink, active ? styles.navLinkActive : ""].filter(Boolean).join(" ")}
            >
              <Icon name={item.icon} size={20} color="currentColor" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className={styles.userCard}>
        <span className={styles.avatar} aria-hidden="true">
          {initialsFor(admin.fullName)}
        </span>
        <span className={styles.userText}>
          <span className={styles.userName}>{admin.fullName}</span>
          <span className={styles.userRole}>{ROLE_LABEL[admin.role]}</span>
        </span>
        <form action={signOutAction} className={styles.signOutForm}>
          <IconButton type="submit" icon="log-out" label="Sign out" tone="inverse" size="sm" />
        </form>
      </div>
    </aside>
  );
}
