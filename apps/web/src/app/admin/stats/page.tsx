import type { Metadata } from "next";
import InfoHeader from "@/components/modules/InfoHeader";
import AdminStats from "@/components/modules/AdminStats";

export const metadata: Metadata = {
  title: "Stats",
  robots: { index: false, follow: false },
};

export default function StatsAdminPage() {
  return (
    <main>
      <section className="container row__md">
        <InfoHeader label="Adeptus Administratum · Admin" title="Stats" />
        <AdminStats />
      </section>
    </main>
  );
}
