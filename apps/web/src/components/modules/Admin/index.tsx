"use client";

import { useQuery } from "convex/react";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import AccountShell from "@/components/modules/Account";
import SectionHeader from "@/components/modules/Account/SectionHeader";
import { adminNav } from "./nav";

/**
 * The admin section's sidebar layout, shown only to accounts in ADMIN_EMAILS.
 * This only decides what's displayed: every admin Convex function checks the
 * account itself, so the data stays private either way.
 */
export default function AdminShell({
  children,
  initialCollapsed,
}: {
  children: ReactNode;
  initialCollapsed?: boolean;
}) {
  const isAdmin = useQuery(api.reports.isAdmin);

  if (isAdmin === undefined) return <SectionHeader title="Admin" description="Loading…" />;
  if (!isAdmin) {
    return <SectionHeader title="Admin" description="This area is only available to the Archive's admins." />;
  }

  return (
    <AccountShell nav={adminNav} root="/admin" label="Admin" initialCollapsed={initialCollapsed}>
      {children}
    </AccountShell>
  );
}
