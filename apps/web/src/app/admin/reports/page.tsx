import type { Metadata } from "next";
import SectionHeader from "@/components/modules/Account/SectionHeader";
import ReportsInbox from "@/components/modules/ReportsInbox";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsAdminPage() {
  return (
    <>
      <SectionHeader title="Reports" description="Site issues, missing books and feedback from the forms" />
      <ReportsInbox />
    </>
  );
}
