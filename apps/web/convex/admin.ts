import { v } from "convex/values";
import { query } from "./_generated/server";
import { isAdminUser } from "./reports";

// Site analytics for the admin stats page: who has signed up and what they've
// tracked. Only accounts in ADMIN_EMAILS can read it.
//
// Reads every row of the user tables, which is fine at the Archive's size; past
// several thousand tracked rows this should move to running totals (for
// example the @convex-dev/aggregate component). The page loads it once per
// visit instead of subscribing, so it doesn't re-run on every tracking click.

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

/** Accounts grouped by how many books they've tracked */
const LIBRARY_BUCKETS = [
  { label: "None", min: 0, max: 0 },
  { label: "1–4", min: 1, max: 4 },
  { label: "5–19", min: 5, max: 19 },
  { label: "20–49", min: 20, max: 49 },
  { label: "50+", min: 50, max: Infinity },
];

const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

type UserStats = {
  id: string;
  email: string | null;
  signedUp: number;
  verified: boolean;
  lastActive: number | null;
  tracked: number;
  want: number;
  reading: number;
  read: number;
  owned: number;
  favorites: number;
  lists: number;
  listBooks: number;
};

type BookStats = { bookId: string; users: number; want: number; reading: number; read: number; owned: number; inLists: number };

export const stats = query({
  // the viewer's offset from UTC in minutes (Date#getTimezoneOffset), so days
  // in the timeline are the admin's own days
  args: { tzOffset: v.optional(v.number()) },
  handler: async (ctx, { tzOffset = 0 }) => {
    if (!(await isAdminUser(ctx))) throw new Error("Not allowed");

    const [users, tracked, favorites, lists, listItems] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("tracked").collect(),
      ctx.db.query("favorites").collect(),
      ctx.db.query("readingLists").collect(),
      ctx.db.query("readingListItems").collect(),
    ]);

    const byUser = new Map<string, UserStats>(
      users.map((u) => [
        u._id,
        {
          id: u._id,
          email: u.email ?? null,
          signedUp: u._creationTime,
          verified: !!u.emailVerificationTime,
          lastActive: null,
          tracked: 0,
          want: 0,
          reading: 0,
          read: 0,
          owned: 0,
          favorites: 0,
          lists: 0,
          listBooks: 0,
        },
      ]),
    );
    const touch = (userId: string, at: number) => {
      const u = byUser.get(userId);
      if (u && (u.lastActive === null || at > u.lastActive)) u.lastActive = at;
      return u;
    };

    const byBook = new Map<string, BookStats>();
    const book = (bookId: string) => {
      let b = byBook.get(bookId);
      if (!b) byBook.set(bookId, (b = { bookId, users: 0, want: 0, reading: 0, read: 0, owned: 0, inLists: 0 }));
      return b;
    };

    for (const t of tracked) {
      const u = touch(t.userId, t.updatedAt);
      const b = book(t.bookId);
      b.users++;
      if (t.owned) b.owned++;
      if (t.status) b[t.status]++;
      if (!u) continue;
      u.tracked++;
      if (t.owned) u.owned++;
      if (t.status) u[t.status]++;
    }
    for (const f of favorites) {
      const u = touch(f.userId, f._creationTime);
      if (u) u.favorites++;
    }
    for (const l of lists) {
      const u = touch(l.userId, l.updatedAt);
      if (u) u.lists++;
    }
    for (const i of listItems) {
      const u = touch(i.userId, i._creationTime);
      if (u) u.listBooks++;
      book(i.bookId).inLists++;
    }

    const now = Date.now();
    const rows = [...byUser.values()];
    const count = (status: "want" | "reading" | "read") => tracked.filter((t) => t.status === status).length;

    // --- the timeline: one entry per day, in the viewer's timezone ---
    const dayIndex = (ms: number) => Math.floor((ms - tzOffset * 60000) / DAY);
    type Day = { tracked: number; signups: number };
    const days = new Map<number, Day>();
    const day = (ms: number) => {
      const i = dayIndex(ms);
      let d = days.get(i);
      if (!d) days.set(i, (d = { tracked: 0, signups: 0 }));
      return d;
    };
    // every day each account did something, for the active-accounts chart and returning users
    const activeDays = new Map<string, Set<number>>();
    const activity = (userId: string, ms: number) => {
      day(ms);
      let set = activeDays.get(userId);
      if (!set) activeDays.set(userId, (set = new Set()));
      set.add(dayIndex(ms));
    };

    for (const u of users) day(u._creationTime).signups++;
    for (const t of tracked) {
      day(t._creationTime).tracked++;
      activity(t.userId, t._creationTime);
      activity(t.userId, t.updatedAt);
    }
    for (const f of favorites) activity(f.userId, f._creationTime);
    for (const l of lists) activity(l.userId, l.updatedAt);
    for (const i of listItems) activity(i.userId, i._creationTime);

    // every day from the first signup to today, including quiet ones
    const first = Math.min(...days.keys(), dayIndex(now));
    const timeline = [];
    for (let i = first; i <= dayIndex(now); i++) {
      const d = days.get(i);
      timeline.push({
        // midnight of that day in the viewer's timezone, as a UTC timestamp
        start: i * DAY + tzOffset * 60000,
        tracked: d?.tracked ?? 0,
        signups: d?.signups ?? 0,
      });
    }
    // each account's active days as day starts, without saying whose, so the
    // page can count distinct accounts over any range (a week's active
    // accounts can't be summed from its days)
    const activeDayStarts = [...activeDays.values()].map((set) =>
      [...set].sort((a, b) => a - b).map((i) => i * DAY + tzOffset * 60000),
    );

    // --- engagement ---
    const activeRows = rows.filter((u) => u.lastActive !== null);
    const library = LIBRARY_BUCKETS.map((b) => ({
      label: b.label,
      accounts: rows.filter((u) => u.tracked >= b.min && u.tracked <= b.max).length,
    }));

    // which email providers accounts use: a quick check for odd clusters,
    // without listing anyone's address
    const domains = new Map<string, { accounts: number; active: number }>();
    for (const u of rows) {
      const domain = u.email?.split("@")[1]?.toLowerCase() ?? "(none)";
      const d = domains.get(domain) ?? { accounts: 0, active: 0 };
      d.accounts++;
      if (u.lastActive !== null) d.active++;
      domains.set(domain, d);
    }
    const topDomains = [...domains.entries()]
      .map(([domain, d]) => ({ domain, ...d }))
      .sort((a, b) => b.accounts - a.accounts)
      .slice(0, 10);

    return {
      generatedAt: now,
      totals: {
        users: users.length,
        verified: rows.filter((u) => u.verified).length,
        active: rows.filter((u) => u.lastActive !== null).length,
        activeThisWeek: rows.filter((u) => u.lastActive !== null && u.lastActive > now - WEEK).length,
        newThisWeek: users.filter((u) => u._creationTime > now - WEEK).length,
        tracked: tracked.length,
        distinctBooks: new Set(tracked.map((t) => t.bookId)).size,
        want: count("want"),
        reading: count("reading"),
        read: count("read"),
        owned: tracked.filter((t) => t.owned).length,
        favorites: favorites.length,
        lists: lists.length,
        listBooks: listItems.length,
        // active on two or more different days
        returning: [...activeDays.values()].filter((d) => d.size >= 2).length,
        medianTracked: median(activeRows.map((u) => u.tracked)),
      },
      timeline,
      activeDays: activeDayStarts,
      library,
      domains: topDomains,
      users: rows.sort((a, b) => b.signedUp - a.signedUp),
      topBooks: [...byBook.values()].sort((a, b) => b.users - a.users || b.inLists - a.inLists).slice(0, 25),
    };
  },
});
