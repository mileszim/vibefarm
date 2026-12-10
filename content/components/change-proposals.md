---
title: Change proposals and review
summary: Letting people and agents suggest changes to content they do not own, so that someone accountable accepts, edits or declines each one, with every proposal recording what it was based on, who made it, for whom, and why.
status: draft
tags: [review, collaboration, ai-agents, workflow]
uses:
  - ref: components/access-control
    need: required
    note: Who may propose, who may review, and which changes skip review are set per space or per document. Reviewing a change needs access to the document as well as the reviewer role.
  - ref: components/notifications
    need: required
    note: Reviewers get a digest of new proposals, not a notification for each one. Proposers hear the outcome and the reason.
  - ref: patterns/optimistic-concurrency
    need: required
    note: Every proposal names the revision it was written against. Accepting it over a newer revision is a merge or a conflict, never an overwrite.
  - ref: patterns/idempotency-keys
    need: required
    note: Agents retry. The same proposal sent twice is stored once.
---

## What it does

Separates writing a change from publishing it. Anyone allowed to propose writes a change, and someone accountable for the content decides. It is the suggestion mode of a document editor, the pull request of a code repository and the moderation queue of a forum, applied to any content that other people rely on.

It matters more once agents write. An agent can propose more in an hour than a team reviews in a week, it can be wrong with complete confidence, and it may have been steered by something it read. Review keeps a person accountable for what becomes shared knowledge, without making that person do the writing.

## Behavior

- **A proposal is complete and reviewable on its own**: the target document or a new one, the revision it was based on, the change, a short reason, the evidence (links to sources, or the task or conversation it came from), the proposer, and the person the proposer acted for.
- **The reviewer sees a diff against the current revision**, with the evidence beside it, and can accept, edit and accept, decline with a reason, or mark it as a duplicate of another proposal or of existing content.
- **Accepting creates a revision** that records the proposal, the proposer and the reviewer. History shows, for example, "proposed by the support assistant for Ana, accepted by Priya".
- **Accepting a stale proposal is a merge.** If the document changed after the proposal's base revision, the change applies only where it does not touch what changed in between; anything else is shown to the reviewer as a conflict. See [An accepted proposal undoes edits made since it was written](/edge-cases/proposal-applied-over-newer-edit).
- **Proposals are checked before anyone sees them**: size, format, links that resolve, no credentials, and not already said by the document or by an open proposal. Duplicates are attached to the existing proposal, with their evidence, instead of being queued again. See [Agents propose changes faster than anyone can review them](/edge-cases/agent-proposals-flood-review).
- **Proposals expire.** One left unreviewed for a set time, such as 30 days, is closed with a notice to the proposer. A queue that only grows is not being reviewed.
- **Review rules are explicit and per space**: who may publish without review, which changes always need it (to canonical documents, to permissions-related content, anything written by an agent), and who reviews (the document's owner, then the space's owners).
- **The proposer can always see what happened**, including the reviewer's reason. Agents read this to learn what gets accepted.

## Decisions

- **Who skips review.** Review on everything makes owners a bottleneck and gets rubber-stamped. A common split is that people edit drafts directly, while canonical documents and every agent write go through proposals.
- **An automated first read.** A model can read each proposal against the existing content and recommend accepting or declining, with reasons, so the person's decision takes seconds. Its input is untrusted text, and it should not decide alone where its mistakes would spread to everyone.
- **Proposals that span documents.** One proposal per document is easiest to review. A change that has to land in several documents at once, such as renaming a concept everywhere, needs to be accepted or declined as one.

## Operating it

- Watch the age of the oldest open proposal, and the acceptance rate per proposer. A proposer, person or agent, whose proposals are mostly declined needs better instructions or fewer permissions.
- When a reviewer leaves or is deactivated, reassign their documents and open proposals. A proposal waiting for someone who has gone is never reviewed.
