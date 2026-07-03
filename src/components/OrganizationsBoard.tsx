"use client";

// Organizations: the external clubs/societies QCS deals with. Frictionless
// add (no duplicate gating — see CONTEXT.md), expandable rows for editing,
// contacts listed under their org. Deletes are admin-only by RLS policy,
// so a delete that affects zero rows is reported as such.

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface OrgRow {
  id: string;
  name: string;
  kind: string | null;
  website: string | null;
  emails: string[];
  phones: string[];
  notes: string | null;
  contacts: { id: string; full_name: string; title: string | null }[];
}

export default function OrganizationsBoard() {
  const [supabase] = useState(() => createClient());
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("");
  const [website, setWebsite] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("organizations")
      .select("*, contacts(id, full_name, title)")
      .order("name");
    if (error) {
      setError(error.message);
    } else {
      setError(null);
      setOrgs(data ?? []);
    }
  }, [supabase]);

  useEffect(() => {
    // load is async: its setState calls run after the fetch resolves, not
    // synchronously in the effect body (the case this rule guards).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return orgs;
    }
    return orgs.filter(
      (org) =>
        org.name.toLowerCase().includes(q) ||
        (org.kind ?? "").toLowerCase().includes(q),
    );
  }, [orgs, search]);

  async function addOrg(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("organizations").insert({
      name: name.trim(),
      kind: kind.trim() || null,
      website: website.trim() || null,
    });
    if (error) {
      setError(error.message);
    } else {
      setName("");
      setKind("");
      setWebsite("");
      load();
    }
  }

  async function removeOrg(org: OrgRow) {
    if (!window.confirm(`Delete ${org.name}?`)) {
      return;
    }
    const { data, error } = await supabase
      .from("organizations")
      .delete()
      .eq("id", org.id)
      .select("id");
    if (error) {
      setError(error.message);
    } else if (!data?.length) {
      setError("Only admins can delete organizations.");
    } else {
      load();
    }
  }

  return (
    <section className="space-y-4">
      <form onSubmit={addOrg} className="flex flex-wrap items-end gap-2">
        <input
          required
          placeholder="Organization name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-48 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          placeholder="Kind (e.g. student club)"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="w-44 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          type="url"
          placeholder="Website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="w-52 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
        >
          Add organization
        </button>
      </form>

      <input
        placeholder="Search organizations…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-sm rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
      />

      {error && <p className="text-sm text-red-500">{error}</p>}

      {visible.length === 0 ? (
        <p className="text-sm text-black/50 dark:text-white/50">
          {orgs.length === 0
            ? "No organizations yet — add the first one above."
            : "No organizations match the search."}
        </p>
      ) : (
        <ul className="space-y-2">
          {visible.map((org) => (
            <li
              key={org.id}
              className="rounded-xl border border-black/10 dark:border-white/15"
            >
              <button
                type="button"
                onClick={() =>
                  setExpandedId(expandedId === org.id ? null : org.id)
                }
                className="flex w-full items-center gap-3 p-3 text-left"
              >
                <span className="flex-1">
                  <span className="text-sm font-semibold">{org.name}</span>
                  {org.kind && (
                    <span className="ml-2 text-xs text-black/50 dark:text-white/50">
                      {org.kind}
                    </span>
                  )}
                </span>
                <span className="text-xs text-black/50 dark:text-white/50">
                  {org.contacts.length} contact
                  {org.contacts.length === 1 ? "" : "s"}
                </span>
                <span className="text-black/40 dark:text-white/40">
                  {expandedId === org.id ? "▾" : "▸"}
                </span>
              </button>
              {expandedId === org.id && (
                <OrgDetail
                  org={org}
                  onChanged={load}
                  onDelete={() => removeOrg(org)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OrgDetail({
  org,
  onChanged,
  onDelete,
}: {
  org: OrgRow;
  onChanged: () => void;
  onDelete: () => void;
}) {
  const [supabase] = useState(() => createClient());
  const [name, setName] = useState(org.name);
  const [kind, setKind] = useState(org.kind ?? "");
  const [website, setWebsite] = useState(org.website ?? "");
  const [notes, setNotes] = useState(org.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error } = await supabase
      .from("organizations")
      .update({
        name: name.trim(),
        kind: kind.trim() || null,
        website: website.trim() || null,
        notes: notes.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", org.id);
    if (error) {
      setError(error.message);
    } else {
      setMessage("Saved.");
      onChanged();
    }
    setSaving(false);
  }

  return (
    <div className="space-y-3 border-t border-black/10 p-3 dark:border-white/15">
      {org.contacts.length > 0 && (
        <div>
          <p className="text-xs font-medium text-black/50 dark:text-white/50">
            Contacts
          </p>
          <ul className="mt-1 space-y-0.5 text-sm">
            {org.contacts.map((contact) => (
              <li key={contact.id}>
                {contact.full_name}
                {contact.title && (
                  <span className="text-black/50 dark:text-white/50">
                    {" "}
                    — {contact.title}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={save} className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Name"
            className="min-w-48 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
          />
          <input
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            placeholder="Kind"
            aria-label="Kind"
            className="w-44 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
          />
          <input
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="Website"
            aria-label="Website"
            className="w-52 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
          />
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes"
          aria-label="Notes"
          rows={2}
          className="w-full rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm text-red-500 hover:bg-red-500/10 dark:border-white/20"
          >
            Delete
          </button>
          {message && <span className="text-sm text-emerald-600">{message}</span>}
          {error && <span className="text-sm text-red-500">{error}</span>}
        </div>
      </form>
    </div>
  );
}
