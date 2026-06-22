---
tags:
  - qcs-crm
  - adr
title: ADR 0001 — Split data into a shared layer and a personal layer
type: adr
status: accepted-superseded
---
> [!info] Status: Accepted
> Part of the [[SPEC|QCS CRM plan]]. See the [[CONTEXT|glossary]].

## Context
The CRM needs per-user AI trust settings ("if I turn on auto-apply, it only affects my view") AND shared fields that the whole team coordinates on (a partnership's temperature, its events). These two requirements directly conflict for any field that is a single shared row: a per-user toggle cannot govern writes to a row that everyone shares, because one user's auto-applied write would silently change the data under every other user.

We also reframed the product mid-planning: the center of gravity is an AI-built *persona* of each external contact, assembled from a member's own notes, transcripts, and emails, used for meeting prep. That persona is inherently personal — two members can have legitimately different reads of the same person from their own interactions.

## Decision
Partition all CRM data into two layers:

- **Shared layer**: partnerships, orgs, events, canonical contact records, shared temperatures. One copy, team-visible. Writes are confirm-only and team-visible. AI may propose but never auto-applies here.
- **Personal layer**: a member's notes, journals, transcripts, emails, and the AI-built persona and private temperature-sense derived from them. Per-user; only the author reads/writes. The AI trust toggle (auto-apply) operates only here.

Per-user trust settings therefore attach to the personal layer. The shared layer is always confirm-and-team-visible regardless of any user's toggle.

## Consequences
- Supabase row-level security must distinguish "team can read/write" from "author only", rather than one flat access model.
- The UI must be honest about which layer a given piece of data lives on, so users know which numbers are team-verified vs. personal.
- More schema and policy complexity than a single flat table — accepted as the cost of coherent per-user trust plus shared coordination.
- Resolves the per-contact-vs-partnership temperature question: shared partnership temperature (team read, confirm-only) and personal temperature-sense (private, auto-OK) are simply different layers, not a contradiction.

## Alternatives considered
- **Single shared layer, per-user toggle**: incoherent — rejected (the core conflict).
- **Everything personal, no shared truth**: breaks team coordination on the pipeline board — rejected.

> [!warning] Partially superseded by [[0002-two-databases]]
> The shared/personal *layer* concept survives, but the layers became two physically separate databases rather than two schemas (or RLS policies) within one database, once the credential-holder threat model was identified.
