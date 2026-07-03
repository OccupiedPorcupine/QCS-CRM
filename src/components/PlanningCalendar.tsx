"use client";

// The central planning calendar: month grid of shared calendar_events with
// quick-add, plus the Google Calendar sync controls (see CalendarSync).
// A visibility tool, not a scheduler — no invites, no time zones.

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dayKey, monthGrid, monthGridRange, timeLabel } from "@/lib/calendar";
import type { CalendarEvent } from "@/lib/types";
import CalendarSync from "@/components/CalendarSync";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_LABEL = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
});

export default function PlanningCalendar() {
  const [supabase] = useState(() => createClient());
  const today = useMemo(() => new Date(), []);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedKey, setSelectedKey] = useState(dayKey(today));
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    const { from, to } = monthGridRange(year, month);
    const { data, error } = await supabase
      .from("calendar_events")
      .select("*")
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString())
      .order("starts_at");
    if (error) {
      setError(error.message);
    } else {
      setError(null);
      setEvents(data ?? []);
    }
  }, [supabase, year, month]);

  useEffect(() => {
    // loadEvents is async: its setState calls run after the fetch resolves,
    // not synchronously in the effect body (the case this rule guards).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadEvents();
  }, [loadEvents]);

  const cells = useMemo(() => monthGrid(year, month), [year, month]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const key = dayKey(new Date(event.starts_at));
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    return map;
  }, [events]);

  function shiftMonth(delta: number) {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  }

  function goToday() {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
    setSelectedKey(dayKey(today));
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {MONTH_LABEL.format(new Date(year, month, 1))}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="rounded-md border border-black/15 px-2 py-1 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            ←
          </button>
          <button
            type="button"
            onClick={goToday}
            className="rounded-md border border-black/15 px-2 py-1 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="rounded-md border border-black/15 px-2 py-1 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            →
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-black/10 bg-black/10 dark:border-white/15 dark:bg-white/15">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="bg-background px-2 py-1.5 text-center text-xs font-medium text-black/50 dark:text-white/50"
          >
            {day}
          </div>
        ))}
        {cells.map((cell) => {
          const dayEvents = eventsByDay.get(cell.key) ?? [];
          const selected = cell.key === selectedKey;
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelectedKey(cell.key)}
              className={`min-h-20 bg-background p-1.5 text-left align-top transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${
                selected ? "ring-2 ring-inset ring-blue-500" : ""
              } ${cell.inMonth ? "" : "opacity-40"}`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                  cell.isToday
                    ? "bg-blue-600 font-semibold text-white"
                    : "text-black/70 dark:text-white/70"
                }`}
              >
                {cell.date.getDate()}
              </span>
              <span className="mt-1 block space-y-0.5">
                {dayEvents.slice(0, 3).map((event) => (
                  <span
                    key={event.id}
                    className={`block truncate rounded px-1 text-[11px] leading-4 ${
                      event.source === "google"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                    }`}
                  >
                    {!event.all_day && `${timeLabel(event.starts_at)} `}
                    {event.title}
                  </span>
                ))}
                {dayEvents.length > 3 && (
                  <span className="block px-1 text-[11px] text-black/50 dark:text-white/50">
                    +{dayEvents.length - 3} more
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <DayPanel
        key={selectedKey}
        dayIso={selectedKey}
        events={eventsByDay.get(selectedKey) ?? []}
        onChanged={loadEvents}
      />

      <CalendarSync onSynced={loadEvents} />
    </section>
  );
}

// Selected-day detail: the day's events plus the quick-add form.
function DayPanel({
  dayIso,
  events,
  onChanged,
}: {
  dayIso: string;
  events: CalendarEvent[];
  onChanged: () => void;
}) {
  const [supabase] = useState(() => createClient());
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${dayIso}T00:00:00`));

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const allDay = !startTime;
    const startsAt = new Date(`${dayIso}T${startTime || "00:00"}:00`);
    const endsAt = endTime ? new Date(`${dayIso}T${endTime}:00`) : null;

    const { error } = await supabase.from("calendar_events").insert({
      title: title.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt?.toISOString() ?? null,
      all_day: allDay,
      location: location.trim() || null,
    });
    if (error) {
      setError(error.message);
    } else {
      setTitle("");
      setStartTime("");
      setEndTime("");
      setLocation("");
      onChanged();
    }
    setSaving(false);
  }

  async function removeEvent(id: string) {
    const { error } = await supabase
      .from("calendar_events")
      .delete()
      .eq("id", id);
    if (error) {
      setError(error.message);
    } else {
      onChanged();
    }
  }

  return (
    <div className="rounded-xl border border-black/10 p-4 dark:border-white/15">
      <h3 className="text-sm font-semibold">{dayLabel}</h3>

      {events.length === 0 ? (
        <p className="mt-2 text-sm text-black/50 dark:text-white/50">
          Nothing planned.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex items-baseline gap-2 text-sm"
            >
              <span className="w-24 shrink-0 text-xs text-black/50 dark:text-white/50">
                {event.all_day
                  ? "all day"
                  : `${timeLabel(event.starts_at)}${
                      event.ends_at ? `–${timeLabel(event.ends_at)}` : ""
                    }`}
              </span>
              <span className="flex-1">
                {event.title}
                {event.location && (
                  <span className="text-black/50 dark:text-white/50">
                    {" "}
                    · {event.location}
                  </span>
                )}
                {event.source === "google" && (
                  <span className="ml-2 rounded bg-emerald-500/15 px-1 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                    Google
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => removeEvent(event.id)}
                className="text-xs text-black/40 hover:text-red-500 dark:text-white/40"
                aria-label={`Delete ${event.title}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addEvent} className="mt-3 flex flex-wrap items-end gap-2">
        <input
          required
          placeholder="Add an event…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-40 flex-1 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          type="time"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          aria-label="Start time"
          className="rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          type="time"
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
          aria-label="End time"
          className="rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          placeholder="Location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="w-32 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <button
          type="submit"
          disabled={saving || !title.trim()}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
        >
          Add
        </button>
      </form>
      <p className="mt-1 text-xs text-black/40 dark:text-white/40">
        Leave the time empty for an all-day entry.
      </p>

      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
    </div>
  );
}
