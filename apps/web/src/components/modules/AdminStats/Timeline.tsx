"use client";

import { useMemo, useState } from "react";
import styles from "./styles.module.scss";

type Point = { start: number; tracked: number; signups: number };
type Metric = "tracked" | "active" | "signups";

const RANGES = [
  { key: "30d", label: "30 days", days: 30, bucket: 1 },
  { key: "90d", label: "90 days", days: 90, bucket: 1 },
  { key: "1y", label: "1 year", days: 365, bucket: 7 },
  { key: "all", label: "All time", days: Infinity, bucket: 7 },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const CHARTS: { metric: Metric; title: string; unit: string; note?: string }[] = [
  { metric: "tracked", title: "Books tracked", unit: "books" },
  {
    metric: "active",
    title: "Active accounts",
    unit: "accounts",
    note: "Accounts that tracked, favorited or listed something",
  },
  { metric: "signups", title: "Signups", unit: "signups" },
];

const dayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const yearFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

type Bar = { start: number; end: number; tracked: number; signups: number; active: number };

/** Accounts with at least one active day from `from` to `to` (day starts, inclusive) */
function activeBetween(activeDays: number[][], from: number, to: number) {
  return activeDays.filter((account) => account.some((d) => d >= from && d <= to)).length;
}

/**
 * Days grouped into bars: one per day for short ranges, one per week (ending
 * today) for long ones. Active accounts are counted once per bar, however
 * many of its days they were active.
 */
function toBars(timeline: Point[], activeDays: number[][], days: number, bucket: number): Bar[] {
  const recent = Number.isFinite(days) ? timeline.slice(-days) : timeline;
  const bars: Bar[] = [];
  for (let end = recent.length; end > 0; end -= bucket) {
    const slice = recent.slice(Math.max(0, end - bucket), end);
    const start = slice[0].start;
    const last = slice[slice.length - 1].start;
    bars.unshift({
      start,
      end: last,
      tracked: slice.reduce((n, p) => n + p.tracked, 0),
      signups: slice.reduce((n, p) => n + p.signups, 0),
      active: activeBetween(activeDays, start, last),
    });
  }
  return bars;
}

function BarChart({
  bars,
  metric,
  title,
  unit,
  note,
  weekly,
  activeInRange,
}: {
  bars: Bar[];
  metric: Metric;
  title: string;
  unit: string;
  note?: string;
  weekly: boolean;
  /** distinct accounts active anywhere in the range; the bars can't be summed for it */
  activeInRange: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map((b) => b[metric]));
  const headline = metric === "active" ? activeInRange : bars.reduce((n, b) => n + b[metric], 0);
  const describe = (b: Bar) =>
    weekly && b.end !== b.start ? `${dayFormat.format(b.start)} – ${dayFormat.format(b.end)}` : yearFormat.format(b.start);
  const hovered = hover === null ? null : bars[hover];

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.chartHead}>
        <span className={styles.statLabel}>{title}</span>
        <strong className={styles.chartTotal}>{headline.toLocaleString()}</strong>
        <span className={styles.statNote}>in this range</span>
      </figcaption>

      <div
        className={styles.plot}
        role="img"
        aria-label={`${title}: ${headline} ${unit}, ${weekly ? "per week" : "per day"}, from ${describe(bars[0])} to ${describe(bars[bars.length - 1])}`}
        onMouseLeave={() => setHover(null)}
      >
        <span className={styles.axisMax} aria-hidden="true">
          {max}
        </span>
        <div className={styles.columns}>
          {bars.map((b, i) => (
            <div
              key={b.start}
              className={`${styles.column} ${hover === i ? styles.hovered : ""}`}
              onMouseEnter={() => setHover(i)}
            >
              {b[metric] > 0 && <span className={styles.fill} style={{ height: `${(b[metric] / max) * 100}%` }} />}
            </div>
          ))}
        </div>
        {hovered && hover !== null && (
          <div
            className={styles.tooltip}
            // kept inside the plot: flips to the left of the bar past the halfway point
            style={
              hover < bars.length / 2
                ? { left: `${((hover + 0.5) / bars.length) * 100}%` }
                : { right: `${((bars.length - hover - 0.5) / bars.length) * 100}%` }
            }
            aria-hidden="true"
          >
            <span className={styles.tooltipValue}>
              {hovered[metric].toLocaleString()} {unit}
            </span>
            <span className={styles.tooltipDate}>{describe(hovered)}</span>
          </div>
        )}
      </div>

      <div className={styles.axisX} aria-hidden="true">
        <span>{dayFormat.format(bars[0].start)}</span>
        <span>{weekly ? "per week" : "per day"}</span>
        <span>Today</span>
      </div>
      {note && <p className={styles.statNote}>{note}</p>}
    </figure>
  );
}

/** Tracking, active accounts and signups over time, sharing one range control */
export default function Timeline({ timeline, activeDays }: { timeline: Point[]; activeDays: number[][] }) {
  const [range, setRange] = useState<RangeKey>("30d");
  const { days, bucket } = RANGES.find((r) => r.key === range)!;
  const bars = useMemo(() => toBars(timeline, activeDays, days, bucket), [timeline, activeDays, days, bucket]);

  if (!bars.length) return null;
  const activeInRange = activeBetween(activeDays, bars[0].start, bars[bars.length - 1].end);

  return (
    <div className={styles.timeline}>
      <div className={styles.tabs} role="group" aria-label="Time range">
        {RANGES.map((r) => (
          <button key={r.key} type="button" className={styles.tab} aria-pressed={range === r.key} onClick={() => setRange(r.key)}>
            {r.label}
          </button>
        ))}
      </div>
      <div className={styles.charts}>
        {CHARTS.map((c) => (
          <BarChart key={c.metric} bars={bars} weekly={bucket > 1} activeInRange={activeInRange} {...c} />
        ))}
      </div>
    </div>
  );
}
