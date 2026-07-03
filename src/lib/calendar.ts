// Pure date math for the month-view planning calendar. No time zones on
// purpose (single campus, see CONTEXT.md) — everything is local time.

export interface MonthCell {
  date: Date;
  /** ISO day key, e.g. "2026-07-03" — stable id for grouping events. */
  key: string;
  inMonth: boolean;
  isToday: boolean;
}

/** Local-time day key: "YYYY-MM-DD". */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function sameDay(a: Date, b: Date): boolean {
  return dayKey(a) === dayKey(b);
}

/**
 * The 42 cells (6 weeks, Monday-first) that display a month, including the
 * leading/trailing days of the neighbouring months.
 */
export function monthGrid(year: number, month: number): MonthCell[] {
  const first = new Date(year, month, 1);
  // Monday-first: getDay() is 0 (Sun) … 6 (Sat); shift so Monday is 0.
  const lead = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - lead);
  const today = new Date();

  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    cells.push({
      date,
      key: dayKey(date),
      inMonth: date.getMonth() === month,
      isToday: sameDay(date, today),
    });
  }
  return cells;
}

/** First/last instants of the grid for a month — the event query window. */
export function monthGridRange(year: number, month: number): {
  from: Date;
  to: Date;
} {
  const cells = monthGrid(year, month);
  const from = new Date(cells[0].date);
  const to = new Date(cells[41].date);
  to.setDate(to.getDate() + 1);
  return { from, to };
}

/** "14:00" formatting for event chips; empty for all-day events. */
export function timeLabel(iso: string): string {
  const date = new Date(iso);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
