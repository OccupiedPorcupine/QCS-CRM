---
tags:
  - qcs-crm
  - spec
  - team-facing
title: QCS Team Tool — Proposal for Review
type: spec
---
This is a proposal for a custom tool to help the QCS committee track partnerships, coordinate work, and find meeting times.

> [!note] Scope
> This proposal covers the shared team tool only. It runs in the browser, works on phones and laptops, and does not depend on any individual's computer being switched on.

## The problem

Today, our record of who we're partnering with, who's working on what, and when people are free is spread across chats, spreadsheets, and individual memory. Context gets lost between semesters, and a fair amount of effort goes into simply coordinating meeting times. This tool brings those three areas into one place:

1. **Partnerships** — who we're in contact with and how those relationships are developing.
2. **Work in progress** — a lightweight task tracker that gives visibility into workload and where support is needed.
3. **A shared calendar** — a single view of what's happening, and a way to find meeting times efficiently.

The design intentionally favours simplicity. Each part of the tool can be used independently, so teams can adopt the pieces that are useful to them.

## Partnerships & contacts

At the core of the tool is a shared database of the clubs and societies we work with.

- Each **partnership** represents our ongoing relationship with one club (for example, the Photography Club). It carries a "temperature" — a simple indicator of how the relationship is going (hot, warm, in talks, cold, dormant) — so the health of each relationship is visible at a glance.
- Each partnership contains **events**: the specific initiatives we run together, such as a joint exhibition or a workshop. Every event tracks its own stage (idea, planning, confirmed, done).
- Each partnership also holds **contacts**: the people we deal with directly, along with their role and contact details.

A board view groups all partnerships by temperature, presenting the health of every relationship on a single screen.

### Keeping records clean
The tool is designed so that adding partnerships and contacts is frictionless — anyone can add a record without being interrupted by duplicate-detection prompts. If the same club is added twice, the duplicate records can be selected and **merged** at any point. A merge preserves all information from both records — no notes are lost — and combines everything attached to them into a single entry. The principle is straightforward: make records easy to add, and ensure nothing is lost when tidying up.

## Tasks tracker

The tool includes a lightweight tracker for the work the committee is carrying. Each task has an assignee and a due date, and can be linked to a partnership or an event, so it sits alongside the relationship it relates to.

Using the tracker is optional, and the rest of the tool works the same whether or not a member uses it. Its purpose is visibility rather than oversight: when someone's workload is heavy, the rest of the committee can see it and offer to help.

A **workload view** shows, per person, the number of open tasks and what is due soon — a quick way to see where capacity is tight and where there's room to take on more.

## Shared calendar

A shared view of what's happening across the committee — internal meetings, events, and meetings with external stakeholders. The goal is collective visibility, so that nothing already arranged comes as a surprise.

### Finding meeting times
This is the calendar's most valuable feature. Rather than coordinating availability message by message, the tool models when people are typically busy:

- The **semester structure** is set up once and shared by everyone — weeks 1 to 13, plus reading week and breaks.
- Each committee member records their **weekly pattern**: the times they're regularly committed (classes, work shifts, and similar). This is entered by dragging across a week grid and takes only a few minutes per semester, and specific weeks can be switched off where the pattern doesn't apply.
- On top of that, anyone can add **one-off events** to specific dates.

Together, finding a slot becomes a matter of seeing when the group is normally free and then checking a specific date for anything one-off — without a round of group messages.

> [!tip] Class schedules
> Entering your class timetable is the primary use of the weekly pattern, though it works for any regular commitment. This is most relevant for committee members; subcommittee members aren't expected to fill it in.

## AI assistance (optional)
The tool can optionally interpret plain-language input — for example, typing "meeting with the photography club Thursday to plan the exhibition" to populate a task or event automatically. This runs on each member's own AI account (their own key) and is purely a convenience; the tool is fully functional without it, and fields can always be filled in manually.

## Accounts
Each member has their own login. There are two roles: an admin role for the exec, which manages shared settings such as the semester structure, and a standard member role.