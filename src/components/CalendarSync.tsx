"use client";

// Google Calendar sync controls, both directions via ICS (no OAuth):
// - import: a shared list of subscribed calendar URLs (Google's public or
//   "secret address" ICS links); Sync now (POST /api/calendar/sync) pulls
//   them all into the shared calendar;
// - export: a tokened feed URL Google can subscribe to ("From URL"), plus a
//   plain .ics download.

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CalendarImport } from "@/lib/types";

export default function CalendarSync({ onSynced }: { onSynced: () => void }) {
  const [supabase] = useState(() => createClient());
  const [open, setOpen] = useState(false);
  const [imports, setImports] = useState<CalendarImport[]>([]);
  const [newUrl, setNewUrl] = useState("");
  const [feedToken, setFeedToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadImports = useCallback(async () => {
    const { data } = await supabase
      .from("calendar_imports")
      .select("*")
      .order("created_at");
    setImports(data ?? []);
  }, [supabase]);

  // Each user has one calendar_feeds row (the export token); create it
  // lazily on first open so the subscribe URL can be shown.
  useEffect(() => {
    if (!open) {
      return;
    }
    // Async loads: state lands after the fetches resolve, not synchronously
    // in the effect body (the case the lint rule guards).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadImports();
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return;
      }
      let { data: feed } = await supabase
        .from("calendar_feeds")
        .select("feed_token")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!feed) {
        const { data: created } = await supabase
          .from("calendar_feeds")
          .insert({ user_id: user.id })
          .select("feed_token")
          .single();
        feed = created;
      }
      if (feed) {
        setFeedToken(feed.feed_token);
      }
    })();
  }, [open, supabase, loadImports]);

  async function addImport(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const { error } = await supabase
      .from("calendar_imports")
      .insert({ url: newUrl.trim() });
    if (error) {
      setError(
        error.code === "23505" ? "That calendar is already added." : error.message,
      );
    } else {
      setNewUrl("");
      loadImports();
    }
  }

  async function removeImport(id: string) {
    setError(null);
    const { error } = await supabase
      .from("calendar_imports")
      .delete()
      .eq("id", id);
    if (error) {
      setError(error.message);
    } else {
      loadImports();
    }
  }

  async function syncNow() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/calendar/sync", { method: "POST" });
      const body = await response.json();
      if (!response.ok || body.error) {
        setError(body.error ?? "Sync failed.");
      }
      if (response.ok) {
        const failures = (body.feeds ?? []).filter(
          (feed: { error: string | null }) => feed.error,
        );
        const parts = [`Imported ${body.imported} event(s).`];
        if (body.skippedRecurring) {
          parts.push(`${body.skippedRecurring} repeating series skipped.`);
        }
        if (failures.length) {
          parts.push(
            `Failed: ${failures
              .map(
                (feed: { label: string; error: string }) =>
                  `${feed.label} (${feed.error})`,
              )
              .join(", ")}.`,
          );
        }
        setMessage(parts.join(" "));
        loadImports();
        onSynced();
      }
    } catch {
      setError("Sync failed — is the server running?");
    }
    setBusy(false);
  }

  const feedUrl =
    feedToken && typeof window !== "undefined"
      ? `${window.location.origin}/api/calendar/ics?token=${feedToken}`
      : null;

  return (
    <div className="rounded-xl border border-black/10 p-4 dark:border-white/15">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between text-sm font-semibold"
      >
        Google Calendar sync
        <span className="text-black/40 dark:text-white/40">
          {open ? "▾" : "▸"}
        </span>
      </button>

      {open && (
        <div className="mt-3 space-y-4 text-sm">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-medium">Subscribed calendars</p>
              <button
                type="button"
                onClick={syncNow}
                disabled={busy || imports.length === 0}
                className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
              >
                {busy ? "Syncing…" : "Sync now"}
              </button>
            </div>
            <p className="text-xs text-black/50 dark:text-white/50">
              Paste a Google Calendar ICS address — public, or the{" "}
              <b>Secret address in iCal format</b> from Settings → “Integrate
              calendar”. Repeating events aren’t imported (yet).
            </p>

            {imports.length > 0 && (
              <ul className="space-y-1">
                {imports.map((feed) => (
                  <li key={feed.id} className="flex items-center gap-2">
                    <span className="flex-1 truncate">
                      {feed.label ?? feed.url}
                      {feed.last_synced_at && (
                        <span className="ml-2 text-xs text-black/40 dark:text-white/40">
                          synced {new Date(feed.last_synced_at).toLocaleString()}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeImport(feed.id)}
                      aria-label={`Remove ${feed.label ?? feed.url}`}
                      className="text-xs text-black/40 hover:text-red-500 dark:text-white/40"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={addImport} className="flex gap-2">
              <input
                type="url"
                required
                placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                className="flex-1 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
              />
              <button
                type="submit"
                disabled={!newUrl.trim()}
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
              >
                Add calendar
              </button>
            </form>
          </div>

          <div className="space-y-1.5">
            <p className="font-medium">Subscribe from Google</p>
            <p className="text-xs text-black/50 dark:text-white/50">
              In Google Calendar: Other calendars → “+” → <b>From URL</b> and
              paste this feed (needs the app deployed somewhere Google can
              reach — localhost won’t work). Keep the URL private; the token
              is the only thing protecting it.
            </p>
            {feedUrl && (
              <div className="flex gap-2">
                <input
                  readOnly
                  value={feedUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 rounded-md border border-black/15 px-2 py-1.5 text-xs text-black/60 dark:border-white/20 dark:bg-transparent dark:text-white/60"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(feedUrl);
                    setMessage("Feed URL copied.");
                  }}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Copy
                </button>
                <a
                  href="/api/calendar/ics"
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Download .ics
                </a>
              </div>
            )}
          </div>

          {message && <p className="text-emerald-600">{message}</p>}
          {error && <p className="text-red-500">{error}</p>}
        </div>
      )}
    </div>
  );
}
