"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useConvex, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@convex/_generated/api";
import { getBookTitles, type BookTitle } from "@/app/admin/stats/actions";
import Button from "@/components/ui/Button";
import Timeline from "./Timeline";
import styles from "./styles.module.scss";

type Stats = FunctionReturnType<typeof api.admin.stats>;
type UserRow = Stats["users"][number];
type SortKey = Exclude<Extract<keyof UserRow, string>, "id" | "verified">;

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

const USER_COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "email", label: "Email" },
  { key: "signedUp", label: "Signed up" },
  { key: "lastActive", label: "Last active" },
  { key: "tracked", label: "Tracked", numeric: true },
  { key: "want", label: "Want", numeric: true },
  { key: "reading", label: "Reading", numeric: true },
  { key: "read", label: "Read", numeric: true },
  { key: "owned", label: "Owned", numeric: true },
  { key: "favorites", label: "Favs", numeric: true },
  { key: "lists", label: "Lists", numeric: true },
  { key: "listBooks", label: "In lists", numeric: true },
];

/** "fo•••••@gmail.com": enough to spot odd domains without putting addresses on screen */
function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  if (at < 1) return "•••••";
  return `${email.slice(0, Math.min(2, at))}•••••${email.slice(at)}`;
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <strong className={styles.statValue}>{value.toLocaleString()}</strong>
      {note && <span className={styles.statNote}>{note}</span>}
    </div>
  );
}

function UsersTable({ users }: { users: UserRow[] }) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "signedUp", desc: true });
  // emails are masked until revealed one at a time, so screenshots and screen
  // shares don't show addresses
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const toggleEmail = (id: string) =>
    setRevealed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const sorted = useMemo(() => {
    const dir = sort.desc ? -1 : 1;
    return [...users].sort((a, b) => {
      const x = a[sort.key];
      const y = b[sort.key];
      // empty values (no email, never active) always sink to the bottom
      if (x === null) return 1;
      if (y === null) return -1;
      return (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) * dir;
    });
  }, [users, sort]);

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            {USER_COLUMNS.map((c) => (
              <th
                key={c.key}
                className={c.numeric ? styles.num : undefined}
                aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : undefined}
              >
                <button
                  type="button"
                  onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : c.key !== "email" }))}
                >
                  {c.label}
                  {sort.key === c.key && <span aria-hidden="true">{sort.desc ? " ↓" : " ↑"}</span>}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((u) => (
            <tr key={u.id} className={u.lastActive === null ? styles.inactive : undefined}>
              <td className={styles.email}>
                {u.email === null ? (
                  "(no email)"
                ) : (
                  <button
                    type="button"
                    className={styles.emailToggle}
                    onClick={() => toggleEmail(u.id)}
                    aria-pressed={revealed.has(u.id)}
                    title={revealed.has(u.id) ? "Hide email" : "Show email"}
                  >
                    {revealed.has(u.id) ? u.email : maskEmail(u.email)}
                  </button>
                )}
                {!u.verified && <span className={styles.tag}>Unverified</span>}
              </td>
              <td>{dateFormat.format(u.signedUp)}</td>
              <td>{u.lastActive === null ? "Never" : dateFormat.format(u.lastActive)}</td>
              {USER_COLUMNS.filter((c) => c.numeric).map((c) => (
                <td key={c.key} className={styles.num}>
                  {u[c.key] || ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TopBooks({ books }: { books: Stats["topBooks"] }) {
  const [titles, setTitles] = useState<Map<string, BookTitle>>(new Map());

  useEffect(() => {
    let cancelled = false;
    getBookTitles(books.map((b) => b.bookId)).then((found) => {
      if (!cancelled) setTitles(new Map(found.map((t) => [t._id, t])));
    });
    return () => {
      cancelled = true;
    };
  }, [books]);

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Book</th>
            <th className={styles.num}>Users</th>
            <th className={styles.num}>Want</th>
            <th className={styles.num}>Reading</th>
            <th className={styles.num}>Read</th>
            <th className={styles.num}>Owned</th>
            <th className={styles.num}>In lists</th>
          </tr>
        </thead>
        <tbody>
          {books.map((b) => {
            const t = titles.get(b.bookId);
            return (
              <tr key={b.bookId}>
                <td>
                  {t?.slug ? <Link href={`/books/${t.slug}`}>{t.title}</Link> : (t?.title ?? b.bookId)}
                </td>
                <td className={styles.num}>{b.users}</td>
                <td className={styles.num}>{b.want || ""}</td>
                <td className={styles.num}>{b.reading || ""}</td>
                <td className={styles.num}>{b.read || ""}</td>
                <td className={styles.num}>{b.owned || ""}</td>
                <td className={styles.num}>{b.inLists || ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Signups, tracking totals and per-user activity, for the Archive's admins */
export default function AdminStats() {
  const isAdmin = useQuery(api.reports.isAdmin);
  const convex = useConvex();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  // loaded once on demand rather than subscribed, so it doesn't re-run on every tracking click
  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setStats(await convex.query(api.admin.stats, { tzOffset: new Date().getTimezoneOffset() }));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [convex]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  if (isAdmin === undefined) return <p className={styles.note}>Loading…</p>;
  if (!isAdmin) return <p className={styles.note}>This page is only available to the Archive&apos;s admins.</p>;
  if (error) return <p className={styles.note}>Couldn&apos;t load the stats.</p>;
  if (!stats) return <p className={styles.note}>Loading…</p>;

  const { totals } = stats;
  const maxLibrary = Math.max(1, ...stats.library.map((b) => b.accounts));
  const percent = (n: number) => (totals.users ? `${Math.round((n / totals.users) * 100)}% of accounts` : undefined);

  return (
    <div className={styles.stats}>
      <div className={styles.toolbar}>
        <span className={styles.note}>As of {timeFormat.format(stats.generatedAt)}</span>
        <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      <section className={styles.block} aria-labelledby="stats-users">
        <h2 id="stats-users" className={styles.heading}>Users</h2>
        <div className={styles.grid}>
          <Stat label="Accounts" value={totals.users} note={`${totals.verified} verified`} />
          <Stat label="New this week" value={totals.newThisWeek} />
          <Stat label="Have done anything" value={totals.active} note={percent(totals.active)} />
          <Stat label="Came back" value={totals.returning} note="Active on 2 or more days" />
          <Stat label="Active this week" value={totals.activeThisWeek} />
        </div>
      </section>

      <section className={styles.block} aria-labelledby="stats-timeline">
        <h2 id="stats-timeline" className={styles.heading}>Over time</h2>
        <Timeline timeline={stats.timeline} activeDays={stats.activeDays} />
      </section>

      <section className={styles.block} aria-labelledby="stats-books">
        <h2 id="stats-books" className={styles.heading}>Tracking</h2>
        <div className={styles.grid}>
          <Stat label="Books tracked" value={totals.tracked} note={`${totals.distinctBooks} different books`} />
          <Stat
            label="Typical library"
            value={totals.medianTracked}
            note="Median books per active account"
          />
          <Stat label="Want to read" value={totals.want} />
          <Stat label="Reading" value={totals.reading} />
          <Stat label="Read" value={totals.read} />
          <Stat label="Owned" value={totals.owned} />
          <Stat label="Favorites" value={totals.favorites} />
          <Stat label="Reading lists" value={totals.lists} note={`${totals.listBooks} books in them`} />
        </div>
      </section>

      <div className={styles.pair}>
        <section className={styles.block} aria-labelledby="stats-library">
          <h2 id="stats-library" className={styles.heading}>Library sizes</h2>
          <p className={styles.note}>Accounts by how many books they&apos;ve tracked</p>
          <dl className={styles.hbars}>
            {stats.library.map((b) => (
              <div key={b.label} className={styles.hbar}>
                <dt>{b.label}</dt>
                <dd>
                  <span className={styles.hbarFill} style={{ width: `${(b.accounts / maxLibrary) * 100}%` }} />
                  <span className={styles.hbarValue}>{b.accounts}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={styles.block} aria-labelledby="stats-domains">
          <h2 id="stats-domains" className={styles.heading}>Email providers</h2>
          <p className={styles.note}>A quick check for unusual clusters of signups</p>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Domain</th>
                  <th className={styles.num}>Accounts</th>
                  <th className={styles.num}>Active</th>
                </tr>
              </thead>
              <tbody>
                {stats.domains.map((d) => (
                  <tr key={d.domain}>
                    <td>{d.domain}</td>
                    <td className={styles.num}>{d.accounts}</td>
                    <td className={styles.num}>{d.active || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className={styles.block} aria-labelledby="stats-top">
        <h2 id="stats-top" className={styles.heading}>Most tracked books</h2>
        {stats.topBooks.length ? <TopBooks books={stats.topBooks} /> : <p className={styles.note}>None yet.</p>}
      </section>

      <section className={styles.block} aria-labelledby="stats-people">
        <h2 id="stats-people" className={styles.heading}>Accounts</h2>
        <p className={styles.note}>Click an email to show or hide it.</p>
        <UsersTable users={stats.users} />
      </section>
    </div>
  );
}
