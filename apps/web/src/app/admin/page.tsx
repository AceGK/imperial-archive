import type { Metadata } from "next";
import AdminOverview from "@/components/modules/Admin/Overview";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return <AdminOverview />;
}
