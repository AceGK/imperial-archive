import OverviewIcon from "@/components/icons/account/overview.svg";
import StatsIcon from "@/components/icons/admin/stats.svg";
import ReportsIcon from "@/components/icons/admin/reports.svg";
import type { AccountNavItem } from "@/components/modules/Account/nav";

/** The admin sidebar; new admin pages go here and appear on the dashboard too */
export const adminNav: { items: AccountNavItem[] }[] = [
  {
    items: [
      {
        href: "/admin",
        label: "Dashboard",
        description: "The admin pages at a glance",
        icon: OverviewIcon,
      },
      {
        href: "/admin/stats",
        label: "Stats",
        description: "Signups, tracked books and each account's activity",
        icon: StatsIcon,
      },
      {
        href: "/admin/reports",
        label: "Reports",
        description: "Site issues, missing books and feedback from the forms",
        icon: ReportsIcon,
      },
    ],
  },
];
