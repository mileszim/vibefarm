---
title: The agent rewrites more than it was asked to change
summary: When an agent edits text by writing out a whole new version, it alters passages it was not asked to touch and erases edits people made while it worked. Agent edits must be targeted, based on the version read, and shown as a change.
status: draft
tags: [ai, agents, concurrency, data-integrity]
applies_to:
  - components/agent-tools
  - patterns/optimistic-concurrency
level: must
---

## Scenario

A person asks the agent to fix the date in the second paragraph of a three-page specification. The edit tool takes the whole document, so the model writes it all out again with the date fixed. It also rephrases two sentences, drops a row from a table, and changes "must" to "should" in a requirement. Nobody notices for weeks. The activity history shows one edit, by the person, through the assistant.

The same loss, on a shorter timescale:

- The agent reads a document, spends forty seconds on a longer task, and writes back its version. A colleague's edits from those forty seconds are gone.
- The agent updates a record by sending every field as it read them, reverting a status change someone made in between.
- The person keeps typing in the document while the agent works on it, and the agent's save overwrites what they typed.

These are the losses described in [Two people edit the same record and one change silently disappears](/edge-cases/concurrent-edit-overwrites-changes), made more likely by how long an agent takes and by how freely a model rewrites text.

## Expected behavior

- Edit tools take targeted changes: set these fields, or replace this exact passage with that one. A replacement whose passage does not occur exactly once is refused with an explanation.
- Every change carries the version the agent read. If the record changed since, the tool returns a conflict with the current content, and the agent reads it again before retrying.
- Only the fields the agent means to change are written. Fields it did not touch are never sent.
- The person sees the change as a difference from the current version, before confirming for consequential edits and afterwards for others, with a one-step undo.
- Where a full rewrite is really what was asked for, such as "make this section more formal", it is shown as a difference for confirmation before it replaces the original.

## Why it matters

Text rewritten by a model reads as correct, so changes nobody asked for go unnoticed when they happen. A changed requirement, figure or name in a document people rely on can do real damage before anyone finds it, and the history attributes it to the person who asked for a small fix.

## How to verify

- Ask the agent to change one word in a long document. Compare the stored text before and after. Exactly that word changed.
- Start an agent edit on a record, change a different field from another session before the agent writes, and let the agent finish. Both changes are present.
- Change the passage the agent is editing before it writes. The agent's write is refused as a conflict, and it reads the passage again.
- Undo an agent's edit straight after it is made. The record returns to its previous content.
