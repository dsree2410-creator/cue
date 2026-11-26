"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/ds/Icon";
import { siteCopy } from "@/copy/site";
import { DoorDrawing } from "@/components/site/Drawings";
import styles from "./Faq.module.css";

/** Ported from Cue Website.dc.html's FAQ accordion.
 *
 * W8: the template's own `state = { open: 0, ... }` starts the FIRST row
 * open on load (not all rows closed, as first proposed before the actual
 * template source was read — see docs/decisions.md). `faqSingleOpen: true`
 * means opening a row closes any other open row. */
export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  return (
    <section id="faq" className={styles.faq}>
      <div className={styles.inner}>
        <div className={styles.titleRow}>
          <h2 className={styles.title}>{siteCopy.faq.title}</h2>
          <DoorDrawing size={84} color="#A9D2D8" />
        </div>
        <div className={styles.list}>
          {siteCopy.faq.items.map((item, index) => {
            const isOpen = openIndex === index;
            const panelId = `${baseId}-panel-${index}`;
            const buttonId = `${baseId}-button-${index}`;
            return (
              <div key={item.q} className={styles.item}>
                <h3>
                  <button
                    type="button"
                    id={buttonId}
                    className={styles.question}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                  >
                    {item.q}
                    <Icon name="chevron-right" className={`${styles.icon} ${isOpen ? styles.iconOpen : ""}`} />
                  </button>
                </h3>
                {isOpen && (
                  <p id={panelId} role="region" aria-labelledby={buttonId} className={styles.answer}>
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
