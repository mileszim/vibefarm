---
title: An accepted proposal undoes edits made since it was written
summary: A proposal that carries the whole document as it was when written replaces every change made since, the moment it is accepted. Proposals must record their base revision and be applied as a change to the current revision, with overlaps shown to the reviewer as conflicts.
applies_to:
  - components/change-proposals
level: must
---

## Scenario

On Monday an agent proposes rewriting the "Deploying" section of a runbook, sending the whole page with its change. On Tuesday the owner fixes a wrong command in the "Rolling back" section. On Thursday a reviewer accepts Monday's proposal. The proposal holds the whole page as it was on Monday, so accepting it replaces the page and Tuesday's fix disappears. The history shows the reviewer as the person who put the wrong command back.

## Expected behavior

- A proposal records the revision it was based on, and its change as a difference from that revision, not only the resulting text.
- If the document is still at the base revision when the proposal is accepted, the change applies directly.
- If the document has changed since, the change is applied to the current revision where the parts it touches are unchanged. Anything that overlaps is shown to the reviewer as a conflict, with both versions.
- The reviewer sees the difference against the current revision, not against the base, so they approve what will actually change.
- Nothing can set a document to a proposal's text without passing through this check.

## Why it matters

Proposals wait, sometimes for weeks, while the document keeps changing. Without this check, every accepted proposal can silently undo someone's fix, and the history blames the reviewer, who approved what looked like a small change.

## How to verify

- Create a proposal, edit an unrelated section, then accept the proposal. Both changes are in the result.
- Create a proposal, edit the same lines it changes, then accept it. The reviewer is shown a conflict and nothing is overwritten.
- Open a stale proposal for review. The difference shown is against the current revision.
