import type { Metadata } from "next";
import SectionHeader from "@/components/modules/Account/SectionHeader";
import AdminStats from "@/components/modules/AdminStats";

export const metadata: Metadata = { title: "Stats" };

export default function StatsAdminPage() {
  return (
    <>
      <SectionHeader title="Stats" description="Signups, tracked books and each account's activity" />
      <AdminStats />
    </>
  );
}
