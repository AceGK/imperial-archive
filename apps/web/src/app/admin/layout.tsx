import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import AdminShell from "@/components/modules/Admin";
import { SIDEBAR_COOKIE } from "@/components/modules/Account/sidebar";

// private: keep out of search results
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // the account sidebar's cookie, scoped to /admin, so it arrives collapsed without a jump
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  return (
    <section className="container">
      <AdminShell initialCollapsed={collapsed}>{children}</AdminShell>
    </section>
  );
}
