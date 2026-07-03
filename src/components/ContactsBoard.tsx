"use client";

// Contacts: the individual people at partner organizations. Frictionless
// add (duplicates allowed, merged later — see CONTEXT.md). Emails/phones
// are multi-valued (arrays) so merge can union them losslessly; entered
// here comma-separated. Deletes are admin-only by RLS policy.

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface ContactRow {
  id: string;
  organization_id: string | null;
  full_name: string;
  title: string | null;
  emails: string[];
  phones: string[];
  notes: string | null;
  organizations: { name: string } | null;
}

interface OrgOption {
  id: string;
  name: string;
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export default function ContactsBoard() {
  const [supabase] = useState(() => createClient());
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [search, setSearch] = useState("");
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("");
  const [orgId, setOrgId] = useState("");
  const [emails, setEmails] = useState("");
  const [phones, setPhones] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [contactsResult, orgsResult] = await Promise.all([
      supabase
        .from("contacts")
        .select("*, organizations(name)")
        .order("full_name"),
      supabase.from("organizations").select("id, name").order("name"),
    ]);
    const firstError = contactsResult.error ?? orgsResult.error;
    if (firstError) {
      setError(firstError.message);
      return;
    }
    setError(null);
    setContacts(contactsResult.data ?? []);
    setOrgs(orgsResult.data ?? []);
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
      return contacts;
    }
    return contacts.filter(
      (contact) =>
        contact.full_name.toLowerCase().includes(q) ||
        (contact.title ?? "").toLowerCase().includes(q) ||
        (contact.organizations?.name ?? "").toLowerCase().includes(q) ||
        contact.emails.some((email) => email.toLowerCase().includes(q)),
    );
  }, [contacts, search]);

  async function addContact(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("contacts").insert({
      full_name: fullName.trim(),
      title: title.trim() || null,
      organization_id: orgId || null,
      emails: splitList(emails),
      phones: splitList(phones),
    });
    if (error) {
      setError(error.message);
    } else {
      setFullName("");
      setTitle("");
      setOrgId("");
      setEmails("");
      setPhones("");
      load();
    }
  }

  async function removeContact(contact: ContactRow) {
    if (!window.confirm(`Delete ${contact.full_name}?`)) {
      return;
    }
    const { data, error } = await supabase
      .from("contacts")
      .delete()
      .eq("id", contact.id)
      .select("id");
    if (error) {
      setError(error.message);
    } else if (!data?.length) {
      setError("Only admins can delete contacts.");
    } else {
      load();
    }
  }

  return (
    <section className="space-y-4">
      <form onSubmit={addContact} className="flex flex-wrap items-end gap-2">
        <input
          required
          placeholder="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="min-w-44 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          placeholder="Role / title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-40 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <select
          value={orgId}
          onChange={(e) => setOrgId(e.target.value)}
          aria-label="Organization"
          className="rounded-md border border-black/15 bg-transparent px-2 py-1.5 text-sm dark:border-white/20"
        >
          <option value="">No organization</option>
          {orgs.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
        <input
          placeholder="Emails (comma-separated)"
          value={emails}
          onChange={(e) => setEmails(e.target.value)}
          className="w-56 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          placeholder="Phones (comma-separated)"
          value={phones}
          onChange={(e) => setPhones(e.target.value)}
          className="w-44 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <button
          type="submit"
          disabled={!fullName.trim()}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
        >
          Add contact
        </button>
      </form>

      <input
        placeholder="Search contacts…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-sm rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
      />

      {error && <p className="text-sm text-red-500">{error}</p>}

      {visible.length === 0 ? (
        <p className="text-sm text-black/50 dark:text-white/50">
          {contacts.length === 0
            ? "No contacts yet — add the first one above."
            : "No contacts match the search."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/10 dark:border-white/15">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-black/50 dark:border-white/15 dark:text-white/50">
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Organization</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Phone</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {visible.map((contact) => (
                <tr
                  key={contact.id}
                  className="border-b border-black/5 last:border-0 dark:border-white/10"
                >
                  <td className="px-3 py-2 font-medium">{contact.full_name}</td>
                  <td className="px-3 py-2 text-black/60 dark:text-white/60">
                    {contact.title ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-black/60 dark:text-white/60">
                    {contact.organizations?.name ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-black/60 dark:text-white/60">
                    {contact.emails.join(", ") || "—"}
                  </td>
                  <td className="px-3 py-2 text-black/60 dark:text-white/60">
                    {contact.phones.join(", ") || "—"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeContact(contact)}
                      aria-label={`Delete ${contact.full_name}`}
                      className="text-xs text-black/40 hover:text-red-500 dark:text-white/40"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
