import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { buildIcs } from "@/lib/ics";
import type { CalendarEvent } from "@/lib/types";

// The shared planning calendar as an ICS feed. Two callers:
// - a signed-in member downloading the calendar (?download=1), and
// - Google Calendar subscribing "From URL" with ?token=<feed_token>
//   (no cookies, so the token authenticates and the service client reads).
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  let events: CalendarEvent[] | null = null;

  if (token) {
    const service = createServiceClient();
    const { data: feed } = await service
      .from("calendar_feeds")
      .select("user_id")
      .eq("feed_token", token)
      .maybeSingle();
    if (!feed) {
      return new NextResponse("Invalid feed token", { status: 401 });
    }
    const { data } = await service
      .from("calendar_events")
      .select("*")
      .order("starts_at");
    events = data;
  } else {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
    const { data } = await supabase
      .from("calendar_events")
      .select("*")
      .order("starts_at");
    events = data;
  }

  const ics = buildIcs(
    (events ?? []).map((event) => ({
      id: event.id,
      title: event.title,
      startsAt: new Date(event.starts_at),
      endsAt: event.ends_at ? new Date(event.ends_at) : null,
      allDay: event.all_day,
      location: event.location,
      notes: event.notes,
    })),
  );

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="qcs-planning-calendar.ics"',
    },
  });
}
