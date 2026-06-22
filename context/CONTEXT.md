---
tags:
  - qcs-crm
  - glossary
title: QCS CRM — Context & Glossary
type: glossary
---
A shared language for the QCS partnership CRM. This file is a glossary only — no implementation details, no specs. When a term here conflicts with how someone is speaking, the glossary wins until we deliberately change it.

Part of the [[SPEC|QCS CRM plan]]. See also [[0001-shared-and-personal-layers]], [[0002-two-databases]], [[0003-availability-model]].

## Core terms

**Organization (org)**
An external club or society QCS deals with (e.g. the Photography Club). Permanent. Owns contacts. In this project the durable QCS↔club relationship is modelled as a *Partnership* (see below) rather than a separate org+deal split.

**Partnership**
The durable relationship between QCS and one organization. Permanent — it persists across many collaborations. Carries a *relationship temperature*. This is what the pipeline board groups and displays. One partnership has many Events.

**Event**
A specific collaboration under a partnership (e.g. "March exhibition", "October workshop"). Each event is its own object with its own lifecycle, independent of the partnership's temperature. A partnership can have many events at different stages.

**Contact**
An individual person at an organization (e.g. Aisha the events officer). Belongs to an org. Carries an optional per-contact temperature (see Temperature).

**Member**
A person on the QCS team who uses the CRM. Has an account. Members are tracked via Tasks (what each member is doing / their actionable items).

**Task**
An actionable item assigned to a Member, usually tied to a partnership or event. Used to track what each member is doing and where they are on it.

## Temperature (two distinct, independent values)

**Partnership temperature** — SHARED
The team's agreed read on how close QCS is to a partner club (e.g. hot / warm / in_talks / cold / dormant). Lives on the shared partnership row. Drives the board. Set by human judgment; AI may *propose* changes but never auto-writes it.

**Contact temperature** — exists at two levels:
- *Shared contact temperature*: the team's agreed read on a person, on the shared contact record. Confirm-only.
- *Personal temperature-sense*: an individual member's private gut feel about a contact, on their personal layer. May be AI-auto-maintained if that member opts in.

These are different numbers with different trust rules. Do not conflate them.

## Two products (separate projects, separate databases)

**Team CRM** (public, multi-user, ships to QCS)
Deliberately simple. A task tracker (who's doing what), a shared context database (who we're in contact with — short-lived profiles, not deep personas), and a shared calendar tied to tasks. Optional AI is bring-your-own-key convenience only (e.g. natural-language task entry); no key = fill fields manually. Runs on Vercel + Supabase with NO dependency on the president's local machine. Everyone enters objective facts here directly.

**Personal tool** (private, single-user — the president only)
A standalone "second brain". The president dumps subjective raw material here: meeting transcripts, email chains, notes. A locally-hosted AI (Ollama, free) builds Personas from that material for meeting prep. Separate database with credentials held only by the president. Does NOT reach into the team DB — keyed by the president's own labels. The president is the only bridge between the two, done by hand.

## Why two databases (not RLS in one)
Collaborators (QCS exec, friends) will have the repo and DB credentials, so they connect as privileged roles and bypass RLS entirely. RLS only protects against application users, not against people holding credentials. For this threat model (trusted collaborators who *could* look) only a physically separate database with president-only credentials actually isolates the private notes. See [[0002-two-databases]].

## No automated sync between the two
The president types objective facts into the public DB (as a normal team member) and dumps subjective material into the private DB separately. They are linked only by the president's judgment, not by machinery. The private tool is standalone for v1 — no cross-DB foreign keys, no sync cron, no reaching into public. A soft link is a known future option, deferred until the absence is actually felt.

## AI behaviour

**Suggestion**
An AI-emitted proposal to change structured data (e.g. "lower Aisha to cold", "add an event"), derived from notes/journals/transcripts. Default behaviour is propose-and-confirm: nothing mutates until a human accepts. Accepted suggestions leave an audit trail linking the change to the source note and the approving member.

**Trust toggle**
A per-user setting to auto-apply AI suggestions. Operates ONLY on that user's personal layer. Never auto-applies to the shared layer. (Open question: whether it may ever cover shared temperature — current answer: no.)

**Persona**
An AI-assembled profile of an external contact, built from one member's accumulated notes/transcripts/emails about that person: what they care about, pain points, what they want from the partnership. Used for meeting prep. Lives on the personal layer.

## Deduplication & merge (Team CRM)

**No blocking on entry.** Duplicates are allowed. Entry is never gated by a duplicate check — friction at entry time is worse than a tidy-up later. Two rows for the same club is untidy, not a crisis.

**No fuzzy detection.** There is no background matcher or "possible duplicates" suggestion engine. The user manually selects the rows they know are the same.

**Merge** folds two manually-selected entities (same entity type) into one:
- *Multi-valued fields* (emails, phones, notes): UNION — keep everything from both, never discard. Duplicates within a field are fine; missing information is not.
- *Single-valued structured fields* (the canonical name, status): the user picks the surviving value.
- *Children* (contacts, events, tasks pointing at the merged rows): all re-parented onto the surviving row. This re-parenting is the core of merge; field-combining is secondary. A merge that orphans children is a bug.

Guiding principle: permissive on entry, never destroy on merge.

## Tasks & calendar (Team CRM)

**Task**
An actionable item with, at minimum, an assignee and a due date. Optionally tied to a partnership/event. Tasks are OPT-IN and low-stakes — the team is not forced to use them. A task's due date renders on the calendar as a deadline marker (not a time block). Tasks and calendar events are separate types that may optionally link.

**Calendar event**
A thing that happens at a specific date/time, with a time span (e.g. "Thu 3-4pm, committee meeting"). Has attendees/location. Exists independently of tasks. The direct-manipulation unit: created by dragging on the calendar UI. An *instance*.

**Calendar (shared)**
A VISIBILITY tool, not a scheduler. Its jobs: (1) everyone sees what everyone's doing / who's overloaded, (2) record when people are unavailable so meetings can be planned without back-and-forth messaging. No invites, RSVPs, availability-finding engine, or time-zone handling (single university, single time zone). Renders calendar events as blocks and task due-dates as markers.

**Workload view** — PRIMARY "who's doing what" screen
Per-member view (open task count, due-this-week, overdue) for load-balancing and spotting who needs help. The calendar grid is the SECONDARY tab, for "what's happening when". Both read the same task/event data — two front-end views, one data model.

**Semester skeleton**
A shared academic-calendar backbone defined once: weeks 1–13 plus reading/midterm breaks. Everyone inherits it. Availability questions resolve against it (e.g. "week 9 is reading week for all").

**Pattern template** (a *rule*, applied programmatically)
A per-member recurring busy/unavailability pattern, painted onto the semester skeleton in a week-view grid, with per-week deselect. Expresses recurring unavailability of any kind (classes, job shifts, "no mornings") — ships with a class-schedule preset but is general. Produces faceless busy-blocks for free/busy math; no titles. Contrast with a calendar event, which is a single dated instance placed directly.

Find-a-meeting-time reads all three layers: semester skeleton, pattern templates, and one-off calendar events.
