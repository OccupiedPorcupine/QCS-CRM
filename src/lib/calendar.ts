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

// --- Continuous-scroll view -------------------------------------------------

export interface MonthBlock {
  year: number;
  month: number;
  /** Stable id for scroll targeting, e.g. "2026-07". */
  id: string;
  label: string;
  /** Monday-first cells; leading nulls pad the first week, no trailing pad. */
  cells: (MonthCell | null)[];
}

const MONTH_LABEL = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
});

export function monthId(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

/**
 * One month for the continuously scrolling calendar. Unlike monthGrid it
 * carries no neighbour-month days, so stacked months never repeat a date.
 */
export function monthBlock(year: number, month: number): MonthBlock {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const cells: (MonthCell | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    cells.push({
      date,
      key: dayKey(date),
      inMonth: true,
      isToday: sameDay(date, today),
    });
  }
  return { year, month, id: monthId(year, month), label: MONTH_LABEL.format(first), cells };
}

/** Normalised year/month arithmetic ({2026, 11} + 2 → {2027, 1}). */
export function addMonths(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

/** "14:00" formatting for event chips; empty for all-day events. */
export function timeLabel(iso: string): string {
  const date = new Date(iso);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
