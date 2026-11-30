'use client';

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "@convex/_generated/api";
import Avatar from "@/components/ui/Avatar";
import SignOutIcon from "@/components/icons/account/sign-out.svg";
import SidebarCollapseIcon from "@/components/icons/sidebar-left-collapse.svg";
import SidebarExpandIcon from "@/components/icons/sidebar-left-expand.svg";
import { accountNav, type AccountNavItem } from "./nav";
import { SIDEBAR_COOKIE } from "./sidebar";
import { formatDate } from "./utils";
import styles from "./styles.module.scss";

/**
 * The sidebar layout for a signed-in section: the account pages by default,
 * and the admin pages with their own `nav`, `root` and `label`.
 */
export default function AccountShell({
  children,
  initialCollapsed = false,
  nav = accountNav,
  root = "/account",
  label = "Account",
}: {
  children: ReactNode;
  initialCollapsed?: boolean;
  nav?: { items: AccountNavItem[] }[];
  /** The section's dashboard, which is only active on its own page */
  root?: string;
  label?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const viewer = useQuery(api.users.viewer);
  const { signOut } = useAuthActions();
  // desktop only: the sidebar shrinks to its icons (phones show it as a tab row)
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    // scoped to the section, so the account and admin sidebars remember their own state
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=${root}; max-age=31536000; samesite=lax`;
  };

  const isActive = (href: string) =>
    href === root ? pathname === href : pathname.startsWith(href);

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""}`}>
      <aside className={styles.sidebar}>
        <button
          type="button"
          className={styles.collapseToggle}
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <SidebarExpandIcon className={styles.collapseIcon} aria-hidden="true" />
          ) : (
            <SidebarCollapseIcon className={styles.collapseIcon} aria-hidden="true" />
          )}
        </button>

        <div className={styles.identity} title={collapsed ? (viewer?.email ?? undefined) : undefined}>
          <Avatar name={viewer?.email} image={viewer?.image} />
          <div className={styles.identityText}>
            <strong>{viewer?.email ?? " "}</strong>
            <span>
              {viewer ? `Member since ${formatDate(viewer.createdAt)}` : " "}
            </span>
          </div>
        </div>

        <nav className={styles.nav} aria-label={label}>
          {nav.map((group, i) => (
            <div key={i} className={styles.navGroup}>
              <ul>
                {group.items.map(({ href, label, icon: Icon, comingSoon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className={`${styles.navLink} ${isActive(href) ? styles.active : ""}`}
                      aria-current={isActive(href) ? "page" : undefined}
                      // the label is hidden when collapsed, so name it on hover
                      title={collapsed ? label : undefined}
                    >
                      <Icon className={styles.navIcon} />
                      <span className={styles.navText}>{label}</span>
                      {comingSoon && <span className={styles.soon}>Soon</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className={styles.navGroup}>
            <button
              type="button"
              className={`${styles.navLink} ${styles.signOut}`}
              onClick={handleSignOut}
              title={collapsed ? "Sign Out" : undefined}
            >
              <SignOutIcon className={styles.navIcon} />
              <span className={styles.navText}>Sign Out</span>
            </button>
          </div>
        </nav>
      </aside>

      <div className={styles.content}>{children}</div>
    </div>
  );
}
