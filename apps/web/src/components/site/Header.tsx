"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/ds/Icon";
import { siteCopy } from "@/copy/site";
import cueMark from "../../../public/images/cue-mark.png";
import styles from "./Header.module.css";

/** Ported from Cue Website.dc.html's header. Sections 4.3/8: hamburger
 * opens a stacked nav (mobile only), closes on link tap, closes on
 * Escape, and returns focus to the toggle button — the last two are new
 * in Phase 3 (the prototype's version does neither). */
export function Header() {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <Image src={cueMark} alt="" width={36} height={36} priority />
        <span className={styles.brandName}>{siteCopy.header.wordmark}</span>
      </div>

      <button
        ref={menuButtonRef}
        type="button"
        className={styles.menuButton}
        aria-expanded={open}
        aria-controls="site-nav"
        aria-label={siteCopy.header.menuLabel}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name={open ? "x" : "menu"} size={22} color="#ffffff" />
        {siteCopy.header.menuLabel}
      </button>

      <nav id="site-nav" aria-label="Main" className={[styles.nav, open ? styles.navOpen : ""].filter(Boolean).join(" ")}>
        {siteCopy.header.nav.map((link) => (
          <a key={link.href} href={link.href} className={styles.navLink} onClick={close}>
            {link.label}
          </a>
        ))}
        <a href="#download" className={styles.downloadPill} onClick={close}>
          {siteCopy.header.downloadPill}
        </a>
      </nav>
    </header>
  );
}
