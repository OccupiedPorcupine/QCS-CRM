import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseCalendarName, parseIcs } from "@/lib/ics";
import type { CalendarImport } from "@/lib/types";

// How far around "now" imported events are kept: Google feeds can contain
// years of history, which would drown the planning calendar.
const IMPORT_PAST_DAYS = 30;
const IMPORT_FUTURE_DAYS = 400;

interface FeedResult {
  label: string;
  imported: number;
  error: string | null;
}

// Pull every subscribed ICS calendar (calendar_imports) into the shared
// planning calendar. Upserts on the ICS UID, so re-syncing updates moved
// events instead of duplicating them.
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: imports } = await supabase
    .from("calendar_imports")
    .select("*")
    .order("created_at");
  if (!imports?.length) {
    return NextResponse.json(
      { error: "No calendars added yet." },
      { status: 400 },
    );
  }

  const results: FeedResult[] = [];
  let skippedRecurring = 0;

  for (const feed of imports as CalendarImport[]) {
    const result = await syncOneFeed(supabase, feed, user.id);
    results.push(result.feed);
    skippedRecurring += result.skippedRecurring;
  }

  const imported = results.reduce((sum, r) => sum + r.imported, 0);
  const failed = results.filter((r) => r.error);
  return NextResponse.json({
    imported,
    skippedRecurring,
    feeds: results,
    // Overall failure only when nothing synced; partial results are a 200.
    ...(failed.length === results.length
      ? { error: "All calendars failed to sync." }
      : {}),
  });
}

async function syncOneFeed(
  supabase: Awaited<ReturnType<typeof createClient>>,
  feed: CalendarImport,
  userId: string,
): Promise<{ feed: FeedResult; skippedRecurring: number }> {
  const label = feed.label ?? feed.url;

  let icsText: string;
  try {
    const response = await fetch(feed.url, {
      headers: { Accept: "text/calendar" },
      cache: "no-store",
    });
    if (!response.ok) {
      return {
        feed: { label, imported: 0, error: `HTTP ${response.status}` },
        skippedRecurring: 0,
      };
    }
    icsText = await response.text();
  } catch {
    return {
      feed: { label, imported: 0, error: "unreachable" },
      skippedRecurring: 0,
    };
  }

  const now = Date.now();
  const from = now - IMPORT_PAST_DAYS * 86_400_000;
  const to = now + IMPORT_FUTURE_DAYS * 86_400_000;
  const events = parseIcs(icsText).filter((event) => {
    const t = event.startsAt.getTime();
    return t >= from && t <= to;
  });
  const skippedRecurring = (icsText.match(/^RRULE/gm) ?? []).length;

  // One row per UID: a second occurrence of the same UID in one batch would
  // make the upsert "affect row a second time" and fail the whole statement.
  const byUid = new Map(events.map((event) => [event.uid, event]));

  if (byUid.size) {
    const { error } = await supabase.from("calendar_events").upsert(
      [...byUid.values()].map((event) => ({
        title: event.title,
        starts_at: event.startsAt.toISOString(),
        ends_at: event.endsAt?.toISOString() ?? null,
        all_day: event.allDay,
        location: event.location,
        notes: event.notes,
        source: "google" as const,
        external_uid: event.uid,
        created_by: userId,
      })),
      { onConflict: "external_uid" },
    );
    if (error) {
      return {
        feed: { label, imported: 0, error: error.message },
        skippedRecurring,
      };
    }
  }

  await supabase
    .from("calendar_imports")
    .update({
      last_synced_at: new Date().toISOString(),
      // Name the feed from its own metadata the first time we see it.
      ...(feed.label ? {} : { label: parseCalendarName(icsText) }),
    })
    .eq("id", feed.id);

  return {
    feed: { label, imported: byUid.size, error: null },
    skippedRecurring,
  };
}
