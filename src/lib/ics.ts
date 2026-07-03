// Minimal iCalendar (RFC 5545) support for the Google Calendar sync:
// parseIcs reads a feed (Google's "secret address" export), buildIcs writes
// our own feed for Google to subscribe to. Pure functions, no dependencies.
//
// Deliberate limits (v1): recurring events (RRULE) are skipped rather than
// expanded, and VALARM/VTODO components are ignored. Good enough for the
// planning calendar's job — visibility of dated one-offs.

export interface IcsEvent {
  uid: string;
  title: string;
  startsAt: Date;
  endsAt: Date | null;
  allDay: boolean;
  location: string | null;
  notes: string | null;
}

interface IcsProperty {
  name: string;
  params: Record<string, string>;
  value: string;
}

/** Unfold RFC 5545 continuation lines (CRLF followed by space or tab). */
function unfoldLines(text: string): string[] {
  const lines = text.split(/\r?\n/);
  const unfolded: string[] = [];
  for (const line of lines) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && unfolded.length) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else if (line.length) {
      unfolded.push(line);
    }
  }
  return unfolded;
}

/** Split "DTSTART;TZID=Asia/Singapore:20260703T140000" into its parts. */
function parseProperty(line: string): IcsProperty | null {
  const colon = findUnquoted(line, ":");
  if (colon < 0) {
    return null;
  }
  const [nameAndParams, value] = [line.slice(0, colon), line.slice(colon + 1)];
  const segments = nameAndParams.split(";");
  const params: Record<string, string> = {};
  for (const segment of segments.slice(1)) {
    const eq = segment.indexOf("=");
    if (eq > 0) {
      params[segment.slice(0, eq).toUpperCase()] = segment
        .slice(eq + 1)
        .replace(/^"|"$/g, "");
    }
  }
  return { name: segments[0].toUpperCase(), params, value };
}

/** Index of the first `char` outside double quotes (params may quote ":"). */
function findUnquoted(line: string, char: string): number {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') {
      inQuotes = !inQuotes;
    } else if (line[i] === char && !inQuotes) {
      return i;
    }
  }
  return -1;
}

/** Un-escape ICS text values: \\n, \\, \; \, */
function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\([;,\\])/g, "$1");
}

/**
 * The UTC offset (ms) of an IANA time zone at a given instant, via Intl —
 * lets us honour TZID parameters without shipping a time-zone database.
 */
function timeZoneOffsetMs(timeZone: string, instant: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts: Record<string, number> = {};
  for (const part of dtf.formatToParts(instant)) {
    if (part.type !== "literal") {
      parts[part.type] = Number(part.value);
    }
  }
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour % 24,
    parts.minute,
    parts.second,
  );
  return asUtc - instant.getTime();
}

/** Parse an ICS DATE or DATE-TIME value into a UTC instant. */
function parseIcsDate(prop: IcsProperty): { date: Date; allDay: boolean } | null {
  const value = prop.value.trim();

  // All-day: VALUE=DATE, e.g. 20260703. Interpreted as local midnight.
  const dateOnly = value.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    const [, y, m, d] = dateOnly.map(Number);
    return { date: new Date(y, m - 1, d), allDay: true };
  }

  const dateTime = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!dateTime) {
    return null;
  }
  const [, y, m, d, hh, mm, ss] = dateTime.map(Number);
  const isUtc = dateTime[7] === "Z";

  if (isUtc) {
    return { date: new Date(Date.UTC(y, m - 1, d, hh, mm, ss)), allDay: false };
  }

  const tzid = prop.params["TZID"];
  if (tzid) {
    // Two-pass: estimate the offset at the naive UTC reading, then re-derive
    // it at the corrected instant so DST boundaries land correctly.
    const naive = Date.UTC(y, m - 1, d, hh, mm, ss);
    let offset = 0;
    try {
      offset = timeZoneOffsetMs(tzid, new Date(naive));
      offset = timeZoneOffsetMs(tzid, new Date(naive - offset));
    } catch {
      offset = 0; // Unknown TZID — fall back to treating it as UTC.
    }
    return { date: new Date(naive - offset), allDay: false };
  }

  // Floating time (no TZID, no Z): treat as server-local.
  return { date: new Date(y, m - 1, d, hh, mm, ss), allDay: false };
}

/** The calendar's display name (X-WR-CALNAME), when the feed carries one. */
export function parseCalendarName(text: string): string | null {
  for (const line of unfoldLines(text)) {
    const prop = parseProperty(line);
    if (prop?.name === "X-WR-CALNAME") {
      return unescapeText(prop.value).trim() || null;
    }
    // Properties before the first component are the calendar's own.
    if (line === "BEGIN:VEVENT") {
      break;
    }
  }
  return null;
}

/**
 * Parse the VEVENTs of an ICS feed. Recurring events (RRULE) and events
 * without UID/DTSTART are skipped — see the header comment.
 */
export function parseIcs(text: string): IcsEvent[] {
  const events: IcsEvent[] = [];
  let current: Map<string, IcsProperty> | null = null;

  for (const line of unfoldLines(text)) {
    if (line === "BEGIN:VEVENT") {
      current = new Map();
      continue;
    }
    if (line === "END:VEVENT") {
      if (current) {
        const event = toIcsEvent(current);
        if (event) {
          events.push(event);
        }
      }
      current = null;
      continue;
    }
    if (current) {
      const prop = parseProperty(line);
      // Last occurrence wins; fine for the properties we read.
      if (prop) {
        current.set(prop.name, prop);
      }
    }
  }
  return events;
}

function toIcsEvent(props: Map<string, IcsProperty>): IcsEvent | null {
  if (props.has("RRULE")) {
    return null;
  }
  const uid = props.get("UID")?.value.trim();
  const start = props.get("DTSTART");
  if (!uid || !start) {
    return null;
  }
  const parsedStart = parseIcsDate(start);
  if (!parsedStart) {
    return null;
  }
  const end = props.get("DTEND");
  const parsedEnd = end ? parseIcsDate(end) : null;

  const status = props.get("STATUS")?.value.trim().toUpperCase();
  if (status === "CANCELLED") {
    return null;
  }

  return {
    uid,
    title: unescapeText(props.get("SUMMARY")?.value ?? "(untitled)"),
    startsAt: parsedStart.date,
    endsAt: parsedEnd?.date ?? null,
    allDay: parsedStart.allDay,
    location: props.get("LOCATION")
      ? unescapeText(props.get("LOCATION")!.value)
      : null,
    notes: props.get("DESCRIPTION")
      ? unescapeText(props.get("DESCRIPTION")!.value)
      : null,
  };
}

// ---------------------------------------------------------------------------
// Feed generation (our calendar → Google "From URL" subscription).

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function toIcsDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export interface FeedEvent {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date | null;
  allDay: boolean;
  location: string | null;
  notes: string | null;
}

/** Build an ICS feed of the shared planning calendar. */
export function buildIcs(events: FeedEvent[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QCS Team CRM//Planning Calendar//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:QCS Planning Calendar",
  ];
  const stamp = toIcsUtc(new Date());

  for (const event of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.id}@qcs-crm`);
    lines.push(`DTSTAMP:${stamp}`);
    if (event.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDateOnly(event.startsAt)}`);
      // All-day DTEND is exclusive; a single-day event ends the next day.
      const end = event.endsAt ?? event.startsAt;
      const endExclusive = new Date(end);
      endExclusive.setDate(endExclusive.getDate() + 1);
      lines.push(`DTEND;VALUE=DATE:${toIcsDateOnly(endExclusive)}`);
    } else {
      lines.push(`DTSTART:${toIcsUtc(event.startsAt)}`);
      if (event.endsAt) {
        lines.push(`DTEND:${toIcsUtc(event.endsAt)}`);
      }
    }
    lines.push(`SUMMARY:${escapeText(event.title)}`);
    if (event.location) {
      lines.push(`LOCATION:${escapeText(event.location)}`);
    }
    if (event.notes) {
      lines.push(`DESCRIPTION:${escapeText(event.notes)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
