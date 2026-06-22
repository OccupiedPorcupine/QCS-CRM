---
status: accepted
tags:
  - qcs-crm
  - adr
title: ADR 0001 — Availability via semester skeleton + pattern templates
type: adr
---
> [!info] Status: Accepted
> Part of the [[BUILD-PLAN|QCS CRM build plan]]. See the [[CONTEXT|glossary]].

## Context
The Team CRM's highest-value job is letting the team find meeting times without back-and-forth messaging — i.e. knowing when people are NOT available. The obvious implementation is real recurring calendar events (each class entered as a weekly recurring event). That is accurate to real dates but tedious to enter (15+ classes per person) and silently rots when timetables change mid-semester — a stale availability calendar is worse than none, because it schedules meetings into clashes.

QCS shares one academic calendar: same term dates, same reading/midterm breaks for everyone.

## Decision
Model availability in three layers rather than as recurring events:

1. **Semester skeleton** — weeks 1–13 plus break weeks, defined once centrally and inherited by everyone. Availability math resolves against it.
2. **Pattern template** — each member paints a recurring weekly busy pattern onto the skeleton (draggable week-grid), with per-week deselect. General-purpose recurring unavailability (classes, shifts), shipping with a class-schedule preset. Produces faceless busy-blocks, re-entered fresh each semester (a natural anti-rot checkpoint).
3. **Calendar events** — one-off dated things (meetings, stakeholder calls), placed directly by dragging on the calendar.

Find-a-meeting-time reads all three: the pattern templates + skeleton give "free in a normal week", the events catch specific-date one-offs.

Conceptual split: pattern templates are *rules* (set once, propagate); calendar events are *instances* (placed directly). Tasks are a separate, opt-in type whose due dates render as markers, not blocks.

## Consequences
- Fast entry (one pattern per semester vs. dozens of recurring events) → people actually maintain it.
- Re-entry each semester is a feature: it's the checkpoint that keeps availability fresh rather than rotting.
- "Free in a normal week" is not automatically "free this specific date" — the two-pass lookup (pattern first, then events) is required and must be reflected in the meeting-finder UX.
- Two entry tools to build (pattern grid + event drag) instead of one — accepted; they share the calendar data model.

## Alternatives considered
- **Recurring calendar events per class**: accurate but high entry friction and rot-prone — rejected as the primary mechanism (still available for ad-hoc recurring things).
- **Free-floating weekly grid with no semester structure**: can't account for shared breaks (reading week) — rejected; the skeleton is what makes shared availability correct.
