---
title: QCS CRM — Full Specification (v1)
tags:
  - qcs-crm
  - spec
type: spec
---
# QCS CRM — Full Specification (v1)

*Consolidated from the planning + grilling session. Companion documents: [[CONTEXT]] (glossary), [[0001-shared-and-personal-layers]], [[0002-two-databases]], [[0003-availability-model]] (architecture decisions).*

---

## 1. Overview

The project is **two separate products** that share a subject (QCS's partnerships and the people behind them) but almost nothing else. They have separate codebases, separate databases, and no automated link.

| | **Team CRM** | **Personal tool** |
|---|---|---|
| Users | Whole QCS team (2–10) | The president only |
| Purpose | Coordinate work, track contacts, find meeting times | Deep relationship intel & meeting prep |
| Hosting | Vercel + Supabase (always-on) | Local, depends on president's Mac |
| AI | Optional, bring-your-own-key | Local Ollama (free), core to the product |
| Database | Public DB | Private DB (president's credentials only) |
| Complexity | Deliberately simple | The hard, interesting part |

The president is the only bridge between them, by hand: objective facts are typed into the Team CRM as a normal team member; subjective raw material (transcripts, emails) is dumped into the Personal tool separately.

**Why two databases rather than one with row-level security:** collaborators will hold the repo and DB credentials, and credential holders bypass RLS entirely. Only a physically separate database with president-only credentials actually isolates the private notes. (See [[0002-two-databases]].)

---

## 2. Domain model (shared concepts)

The core hierarchy, true for both products conceptually though only the Team CRM stores it canonically:

- An **Organization** is an external club/society (Photography Club). Permanent.
- A **Partnership** is the durable QCS↔org relationship. Permanent, persists across many collaborations, carries a relationship **temperature**. This is what the pipeline board groups and shows.
- An **Event** is a specific collaboration under a partnership (March exhibition). Each is its own object with its own lifecycle, independent of the partnership temperature.
- A **Contact** is a person at an org (Aisha the events officer). Has an optional per-contact temperature.
- A **Member** is a QCS team member with an account. Tracked via Tasks.

### Temperature is two independent things
- **Partnership temperature** (shared): the team's agreed read on the relationship (`hot` / `warm` / `in_talks` / `cold` / `dormant`). Drives the board. Human-set; AI may propose but never auto-writes.
- **Contact temperature**: a shared team read on a person *and* (in the Personal tool) the president's private gut-feel. Different numbers, different trust rules.

Events have their own lifecycle separate from temperature: `idea` / `planning` / `confirmed` / `done` / `cancelled`.

---

## 3. Team CRM specification

### 3.1 Context database (partnerships & contacts)
- CRUD for organizations, partnerships, contacts, events.
- Pipeline board: partnerships grouped by temperature.
- Partnership detail: its events (each at its own lifecycle stage), its contacts.
- **No duplicate blocking on entry.** Duplicates are allowed; entry is never gated.
- **No fuzzy detection.** The user manually selects rows they know are the same.
- **Merge** (manually selected, same entity type):
  - Multi-valued fields (emails, phones, notes): **union** — keep everything, never discard.
  - Single-valued fields (canonical name, status): user picks the survivor.
  - All children (contacts, events, tasks) re-parented onto the survivor. *This re-parenting is the core of merge; orphaning children is a bug.*
  - Principle: permissive on entry, never destroy on merge.

### 3.2 Tasks (opt-in, low-stakes)
- A task has, minimum: assignee + due date. Optionally tied to a partnership/event.
- The team is **not** forced to use tasks — functional, but voluntary.
- A task's due date renders on the calendar as a **deadline marker** (not a time block).
- Tasks and calendar events are **separate types** that may optionally link.

### 3.3 Calendar — a visibility tool, not a scheduler
Two jobs only: (1) everyone sees what everyone's doing / who's overloaded, (2) record when people are unavailable so meetings get planned without back-and-forth messaging. **No** invites, RSVPs, availability-finding engine, or time-zone handling (one university, one time zone).

Three layers feed availability:
1. **Semester skeleton** — weeks 1–13 + reading/midterm breaks, defined once, inherited by all. Availability resolves against it.
2. **Pattern template** — each member paints a recurring weekly busy pattern onto the skeleton (draggable week-grid) with per-week deselect. General recurring unavailability (classes, shifts), ships with a class-schedule preset. Produces faceless busy-blocks; no titles. A *rule*.
3. **Calendar events** — one-off dated things, placed directly by dragging. An *instance*.

Find-a-meeting-time reads all three: pattern+skeleton give "free in a normal week", events catch specific-date one-offs. (See [[0003-availability-model]].)

### 3.4 Two primary views over the same data
- **Workload view (primary)** — per-member: open task count, due-this-week, overdue. For load-balancing and spotting who needs help.
- **Calendar grid (secondary tab)** — "what's happening when."
- Both read the same task/event tables — two front-end views, one data model.

### 3.5 Optional AI (bring-your-own-key)
- Pure convenience. A member can paste their own API key and use natural-language task entry ("meeting photography club Thursday to plan the exhibition" → fills task fields).
- No key → fill fields manually. The CRM is fully functional without any AI.
- Never depends on the president's local machine.

### 3.6 Accounts & roles
- Account registration; each member has their own login.
- At minimum two roles: **admin** (president/exec) and **member**. Admin governs team-level settings (e.g. the semester skeleton).
- *(Left open in grilling — finalize the exact permission matrix during Phase 0.)*

---

## 4. Personal tool specification

A standalone single-user "second brain." Does **not** reach into the public DB; keyed by the president's own labels.

### 4.1 Raw material intake
- The president dumps subjective material: meeting transcripts, email chains, notes.
- These are first-class input objects stored in the private DB.

### 4.2 Persona engine
- A **Persona** is a stored, structured profile of a contact: what they care about, pain points, what they want from the partnership.
- **Stored, not generated-fresh-per-view** — reading it is instant and stable.
- **Regenerates on a trigger**: automatically when new material is added for that contact, plus a manual "refresh" button. (Not recomputed on every page load — that would be slow and non-deterministic.)
- Built by the local Ollama model (free, president's compute).

### 4.3 AI suggestion model (propose-and-confirm)
- The AI emits **suggestions** to change structured data (adjust a temperature, add an event, flag an action item), derived from the raw material.
- **Default: propose-and-confirm** — nothing mutates until the president accepts. Accepted suggestions leave an audit trail linking the change to the source material.
- **Trust toggle** (per-user, president-controlled): may auto-apply *low-stakes* extractions (action items, which contact a note refers to). **Temperature changes are ring-fenced** — always confirm, never auto-applied, because a silent wrong temperature write is invisible and expensive, and the hardest thing for a local model to get right.

### 4.4 Meeting prep
- The deliverable: open a contact before a meeting and see their persona — how to handle them, their pain points, what they want — assembled from accumulated material.

---

## 5. Build roadmap

Ordered so each phase ships something usable before the next begins.

### Team CRM (build first — it's what ships to QCS)
- **Phase 0 — Foundation.** Next.js on Vercel, public Supabase DB, account registration + auth, roles (admin/member), core tables. (~1 day of rails.)
- **Phase 1 — Context database.** Orgs, partnerships, contacts, events CRUD; pipeline board by temperature; partnership detail page. The "usable fast" milestone — a real CRM, no AI. Add **merge** here.
- **Phase 2 — Calendar & availability.** Semester skeleton, pattern templates (draggable grid + class preset), calendar events, workload view + calendar grid. This is the team's highest-value feature (meeting-finding).
- **Phase 3 — Tasks + optional AI.** Opt-in task tracker wired to the calendar/workload views; bring-your-own-key natural-language task entry.

### Personal tool (build after the Team CRM is usable)
- **Phase A — Private store + intake.** Separate private DB (president-only creds); upload/store transcripts, emails, notes.
- **Phase B — Persona engine.** Ollama integration; stored personas with trigger-based regeneration + manual refresh.
- **Phase C — Suggestions + meeting prep.** Propose-and-confirm suggestion loop with audit trail and ring-fenced temperature; the meeting-prep contact view.

---

## 6. Open questions (deferred, not resolved)
- Exact role/permission matrix for the Team CRM (who edits what).
- Whether the trust toggle should *ever* extend to shared temperature (current answer: no).
- Whether a future read-only "soft link" lets the Personal tool show the team's live view beside a persona (deferred until the absence is felt).
- Contact-edit policy on shared records (append-only notes vs. overwrite) — leaning append-only for context, overwrite for cheap structured fields.
