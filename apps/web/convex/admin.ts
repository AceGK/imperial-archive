import { query } from "./_generated/server";
import { isAdminUser } from "./reports";

// Site analytics for the admin stats page: who has signed up and what they've
// tracked. Only accounts in ADMIN_EMAILS can read it.
//
// Reads every row of the user tables, which is fine at the Archive's size; past
// several thousand tracked rows this should move to running totals (for
// example the @convex-dev/aggregate component). The page loads it once per
// visit instead of subscribing, so it doesn't re-run on every tracking click.

const WEEK = 7 * 24 * 60 * 60 * 1000;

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
  args: {},
  handler: async (ctx) => {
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

    // signups per week for the last 12 weeks, oldest first
    const weeks = Array.from({ length: 12 }, (_, i) => {
      const end = now - (11 - i) * WEEK;
      const start = end - WEEK;
      return { start, signups: users.filter((u) => u._creationTime > start && u._creationTime <= end).length };
    });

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
      },
      weeks,
      users: rows.sort((a, b) => b.signedUp - a.signedUp),
      topBooks: [...byBook.values()].sort((a, b) => b.users - a.users || b.inLists - a.inLists).slice(0, 25),
    };
  },
});
