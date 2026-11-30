"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import ChevronRight from "@/components/icons/chevron-right.svg";
import SectionHeader from "@/components/modules/Account/SectionHeader";
import styles from "@/components/modules/Account/styles.module.scss";
import { adminNav } from "./nav";

/** The admin dashboard: a card for each admin page, with what needs attention */
export default function AdminOverview() {
  const open = useQuery(api.reports.openCount);
  const sections = adminNav.flatMap((group) => group.items).filter((item) => item.href !== "/admin");

  // a live count beside a page's description, when there's something waiting
  const status: Record<string, string | undefined> = {
    "/admin/reports":
      open && open.new + open.inProgress > 0
        ? `${open.new} new · ${open.inProgress} in progress`
        : open
          ? "Nothing waiting"
          : undefined,
  };

  return (
    <>
      <SectionHeader title="Admin" description="Adeptus Administratum" />

      <div className={styles.cardGrid}>
        {sections.map(({ href, label, description, icon: Icon }) => (
          <Link key={href} href={href} className={styles.linkCard}>
            <span className={styles.linkCardIcon}>
              <Icon />
            </span>
            <span className={styles.linkCardBody}>
              <span className={styles.linkCardTitle}>{label}</span>
              <span className={styles.linkCardDescription}>{description}</span>
              {status[href] && <span className={styles.linkCardDescription}>{status[href]}</span>}
            </span>
            <ChevronRight className={styles.linkCardChevron} />
          </Link>
        ))}
      </div>
    </>
  );
}
