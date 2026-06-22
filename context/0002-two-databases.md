---
status: accepted
tags:
  - qcs-crm
  - adr
title: 'ADR 0002 — Two physically separate databases, not RLS in one'
type: adr
---
> [!info] Status: Accepted. Supersedes the single-DB direction in [[0001-shared-and-personal-layers]]
> Part of the [[SPEC|QCS CRM plan]]. See the [[CONTEXT|glossary]].

The shared/personal *layer* concept from [[0001-shared-and-personal-layers]] survives, but the layers are now separate databases, not schemas in one DB.

## Context
[[0001-shared-and-personal-layers|ADR 0001]] assumed one database with row-level security drawing the line between shared and personal data. That assumption breaks under the real threat model: the CRM is developed and maintained by multiple people (the QCS exec, friends), who will have the repository and the database connection string. Anyone with DB credentials connects as a privileged role, which bypasses RLS entirely. RLS only constrains application users authenticating through the app — it is not a wall against credential holders.

The data in question (candid notes on how to handle real people) is sensitive enough that "a trusted collaborator could read it if they went looking" is not acceptable.

Separately, the product split into a multi-user Team CRM and a single-user Personal tool means the private data has exactly one user (the president), so there is no multi-tenant reason to keep it in the shared DB.

## Decision
Two physically separate databases:
- **Public DB** — the Team CRM's source of truth. Partnerships, contacts, events, tasks. Collaborators have access. The president enters objective facts here as a normal team member.
- **Private DB** — the Personal tool's store. Transcripts, email chains, notes, personas. Credentials held only by the president. The local AI reads this.

No automated sync between them. The president is the manual bridge: objective facts go into public by hand, subjective material into private by hand. No cross-database foreign keys. The private tool is standalone for v1 and does not query the public DB.

## Consequences
- Real isolation: a credential leak or a curious collaborator on the public DB cannot reach the private notes.
- The two stores will diverge (same club, different/absent records) — accepted, because the private tool is keyed by the president's own labels and is not trying to be authoritative about objective facts.
- No sync machinery to build or maintain — simpler operationally than the cross-DB sync that an authoritative-source design would have required.
- A future "soft link" (private tool reads public read-only to show the team's live view beside a persona) is deliberately deferred, not designed in.

## Alternatives considered
- **One DB + RLS + separate schema** ([[0001-shared-and-personal-layers|ADR 0001]]): does not defend against credential holders — rejected once the real threat model was identified.
- **Two DBs with automated public→private sync**: keeps records aligned but reintroduces cross-DB reference rot and a sync cron — rejected as unnecessary once the private tool was scoped as a standalone single-user second brain.
