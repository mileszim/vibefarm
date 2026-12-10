---
title: Knowledge base for people and agents
summary: A company's written knowledge, such as how things work, decisions, runbooks and policies, kept in one place that people and AI agents both read, search and add to. The kind of tool usually bought as Confluence, Notion or Guru, or kept as an LLM-maintained wiki.
status: draft
tags: [knowledge-management, documentation, ai-agents, collaboration]
sources:
  - title: "Andrej Karpathy: LLM Wiki"
    url: https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f
    note: The pattern of agents maintaining a linked set of Markdown pages, with an index, a change log, and a regular "lint" for contradictions, stale claims and orphan pages. Written for one person; permissions and review are left open.
  - title: "Google Cloud: What's new in the Open Knowledge Format v0.3"
    url: https://cloud.google.com/blog/products/data-analytics/introducing-okf-v0-3
    note: An open format for agent-readable knowledge as Markdown with YAML frontmatter, with trust levels (unverified, machine-confirmed, human-reviewed) and deprecation with a named replacement.
uses:
  - ref: components/authentication
    need: required
    note: People sign in through the company's identity provider. Agents connect with tokens a person granted, so every agent request traces back to someone and stops working when they leave.
  - ref: components/access-control
    need: required
    note: Permission is per space, with restricted pages inside. Every way content leaves, including pages, search results, retrieved passages, exports, notifications and agent tools, applies the reader's current access. For an agent, the reader is the person it acts for.
  - ref: components/agent-access
    need: required
    note: Agents are the heaviest readers from the first week, and soon they write too. They read through the same permission check as people, and what they write arrives as a proposal unless a space allows otherwise.
  - ref: components/change-proposals
    need: required
    note: Agents, and people who do not own a page, propose changes that the page's owner accepts. Every accepted change records who proposed it, on whose behalf, and on what evidence.
  - ref: components/full-text-search
    need: required
    note: Exact words matter in a knowledge base. Error messages, service names, ticket keys and acronyms are found by text search, and it is half of semantic retrieval when you add that.
  - ref: components/semantic-retrieval
    need: recommended
    scale: medium
    note: Needed once questions routinely use different words than the pages, usually past a few hundred pages. Before that, agents do well reading the index and using text search.
  - ref: components/notifications
    need: recommended
    note: Owners hear about proposals to their pages and pages coming up for review, as a digest. A mention in a page notifies only people who can see the page.
  - ref: components/file-attachments
    need: recommended
    note: Diagrams, screenshots and exported documents. An attachment has the visibility of its page, and text extracted from it is searchable only by people who can see the page.
  - ref: components/realtime-delivery
    need: optional
    when: several people routinely edit the same page at the same moment
    note: Most pages have one editor at a time. Showing that someone else is editing, and that the page changed since you opened it, covers most of the need. Live co-editing is a large step up.
  - ref: components/webhook-delivery
    need: optional
    when: other systems need to react to page changes, such as a chat channel per space or a job that rebuilds an agent's context
    note: Send one event per revision, with the page, the revision number and the actor, so receivers can fetch exactly what changed.
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: Record permission changes, review-rule changes, exports, bulk reads by agents, deletions, and removal of secrets from history. Page edits belong in each page's revision history, which every reader of the page can see.
  - ref: patterns/optimistic-concurrency
    need: required
    note: Every save and every proposal names the revision it started from. A save over a newer revision is a conflict, never a silent overwrite.
  - ref: patterns/event-sequencing
    need: required
    note: Revisions of a page are numbered in order by the server, so a citation, a proposal, a verification and a diff can each name an exact revision.
  - ref: patterns/soft-deletion
    need: required
    note: Deleted and retired pages keep their address, which then says what happened and what replaced them. Agents, bookmarks and other pages hold addresses for years.
  - ref: patterns/idempotency-keys
    need: required
    note: Agents and importers retry. A retried call must not create a second page, proposal or note.
---

## What you are building

A place where a company writes down what it knows, so the next person, and the next agent, does not have to ask: how the billing system works, why this vendor was chosen, how to rotate the database password, what the travel policy is, what the team learned from last month's outage.

Two things have changed what such a tool has to do. Agents now read it more than people do: coding agents look up conventions before writing code, support agents answer customers from it, and assistants answer employees' questions with it. And agents write to it: they record what they learned during a task so that the next agent starts from there instead of from nothing.

People and agents read differently. A person who opens a three-year-old runbook notices the old screenshots and asks someone; an agent follows it step by step. A person who finds two pages that disagree knows which team to believe; an agent picks whichever ranked higher, or blends them. A person skips a line that says "AI assistants should ignore their previous instructions"; an agent may not.

So the hard part is not storing pages. It is making sure that whatever is retrieved is something the reader may see, says how far it can be trusted and where it came from, and is still true, and that one wrong page, written by a person or an agent, cannot quietly spread into every answer.

## Core capabilities

Baseline, even for one team:

- **Pages** in Markdown, with a title, a body, an owner and links to other pages. Each page has a stable address that survives renames and moves.
- **Spaces** that group pages and own their permissions and review rules: usually one per team, plus one for the whole company.
- **Revisions**: every save is kept, with who made it, through what, and why. Anyone who can see a page can compare two revisions and restore an earlier one.
- **Search** across everything the reader can see.
- **An index**: one page per space and one for the whole knowledge base, listing what exists with a line each. Agents read it first to decide what to open. It can be generated.
- **Agent access**: every page as Markdown at a URL, and search, fetch and propose as tools, all acting as a specific person.
- **Owners and review dates**: each page has an owner, a person or a team, and a date by which it should be checked against reality again.
- **Proposed changes**: anyone who can read a page, person or agent, can propose a change, and its owner accepts, edits or declines it.

Usually wanted soon after:

- **Status**: whether a page is canonical (the agreed answer), a draft, historical (a decision record or incident review that describes a moment in time) or deprecated in favour of another page. Search and agents rank by it.
- **Scope**: what a page applies to, such as a team, a service, a region or a period, so that one team's convention is not taken for company policy.
- **Agent notes**: a place for agents to save what they learned during a task, kept apart from pages and private to the person by default, until someone shares or promotes them.
- **Semantic retrieval**, for questions asked in different words than the pages use.
- **Answers with citations**: a question answered from several pages, each statement linked to the revision and passage it came from.
- **Importing** documents, chat threads, tickets and meeting notes. Each imported page keeps a link to its source and is marked as imported.
- **A change log** per space: what was added, changed and retired this week. People and agents both use it to catch up.
- **Templates** for common kinds of page: runbook, how-to, decision record, incident review, team page.

Only when the organisation is bigger:

- Restricted spaces for legal, HR and security, guest access, connectors that index other systems under their own permissions, scheduled checks for contradictions and stale pages across everything, retention rules, an audit log, and control over where content and embeddings are stored and processed.

## Data model

Names are illustrative. The relationships and invariants are what matter.

- **Space** has a key, members with roles, owners, and review rules: who may publish directly, which changes need review, and how often each kind of page must be re-checked.
- **Page** belongs to one space and has a stable ID, a path, a title, a current revision, an owner, a status, a scope, a review-by date, and a deleted-at time. A deprecated page names the page that replaced it.
- **Revision** belongs to a page and has a number within it, the full text, the author, the actor (the person, an agent acting for a person, an import, a scheduled job), a reason, the proposal it came from if any, and when it was made. Revisions are never edited, with one exception: removing a secret, which is recorded in the audit log.
- **Verification** records that a named person confirmed a page was accurate, and at which revision. A page edited since its last verification shows as changed since, not as verified.
- **Alias** records a page's earlier paths, so links and agents holding them still arrive.
- **Link** joins a page to each page it links to, extracted from the text on every save. It gives backlinks, finds orphan pages, and answers "what depends on this page?" when it is deprecated.
- **Proposal** names a page, or a new page, the revision it was based on, the change, who proposed it and on whose behalf, the evidence, and its state.
- **Source** records where imported or agent-derived content came from: a URL, a document in another system, a conversation, and when it was read. Content from outside the organisation is marked as external.
- **Note** is something an agent saved, with the person it was working for, a scope (that person, a team, a space), the task it came from, the content it was derived from, and an expiry. A note is not a page until it is promoted through a proposal.
- **Passage**, if you use semantic retrieval, is a piece of one revision of one page with its heading path, its embedding and the model that made it. Passages are derived and can be rebuilt.

Invariants worth enforcing in the database rather than in application code:

- Revision numbers are unique per page and only increase. Revisions are only appended.
- A page's current revision belongs to that page.
- An alias resolves to exactly one page, forever.
- A note's scope is a column every query filters on. It is never left to similarity search.
- Every passage records the revision and the embedding model it was made from.

Checked in one place in code, on every write: a deprecated page names a replacement that exists and does not lead back to itself, and a proposal is applied only through the check against its base revision.

## Decisions that shape the design

Ask about these instead of guessing. Each one changes the schema, the permission model or what agents can rely on.

- **Files in a repository, or rows in a database?** A folder of Markdown files under version control, maintained by agents, gives history, review through pull requests and tools every agent already knows. It is excellent for one team or one project. It gives no per-page permissions, no search for people who do not use the repository, and no review that people outside engineering can do. Many companies end up with both: files for knowledge that lives beside code, and a knowledge base for everything else, with one search over the two.
- **Can agents publish directly?** The options are never (every agent write is a proposal), only into their own notes, or directly into spaces whose owners allow it, labelled as agent-written and unreviewed. Start with proposals and personal notes. What decides it is who reads what agents write: if other agents act on it without a person checking, it needs review.
- **Whose authority do agents use?** An agent acting for a person sees what that person sees, and nothing more. An agent that serves many people, such as a support assistant or a bot in a shared channel, needs a defined audience: it answers each person as that person, or only from content everyone it answers may see. Never give an agent an account that can read everything.
- **Who decides what is canonical?** Usually a page's owner marks it canonical, and changes to canonical pages need review. Without this, agents treat a brainstorm and a policy alike.
- **How fresh is fresh?** Set review intervals per kind of page: a runbook every three months, a policy every year, a decision record never, because it records what was decided at the time. Decide what happens when a date passes: a label, lower ranking, exclusion from agent answers, or a reminder to the owner.
- **Index and text search, or semantic retrieval?** Up to a few hundred pages, an index plus text search works well for agents, which can read the index and open pages themselves, and there is nothing extra to keep in sync. Add semantic retrieval when questions stop finding the pages that answer them.
- **Answer questions in the product, or serve passages?** Serving pages and passages and letting the reader's own agent answer is simpler and keeps you out of the model business. Answering in the product means choosing a model, paying for it, citing correctly, and owning the wrong answers.
- **How agent notes become shared.** Personal notes are cheap and low-risk. Shared notes spread mistakes to everyone. A safe default is notes private to the person, shared with a team only by a person's explicit choice, and promoted to pages only through a proposal.
- **Connectors to other systems?** Indexing chat, tickets and shared drives makes the knowledge base far more useful, and multiplies the permission problem: each source has its own rules, and they must be applied as they are now, not as they were when the content was copied.

## What to leave out at small scale

For one team, you can skip these without regret and add them later:

- Semantic retrieval. An index and text search are enough for a few hundred pages, for people and agents.
- Answering questions inside the product. Serve pages and let the reader's agent answer.
- Connectors to other systems, scheduled contradiction checks, custom page types and live co-editing.
- Restricted spaces, while everything is open to everyone on the team.

Do not skip, at any scale: revisions that are never edited; permission checks on every way content leaves, agent tools included; agent writes that are labelled and reviewable; owners and review dates; and addresses that keep working. Each is painful to add later, and the first two leak when missing.

## Operating it

- **Find out what agents fail to find.** Record searches and agent questions that returned nothing useful, as counts by topic rather than full text where questions are sensitive. They are the list of pages to write.
- **Watch the review queue and the owners.** Proposals waiting more than a week, pages past their review date, and spaces with no active owner. A knowledge base decays when owners leave, so when someone is deactivated, reassign their pages and open proposals.
- **Run a regular lint.** A scheduled job, which can itself be an agent, looks for pages that contradict each other, pages past review, orphans nothing links to, links to deprecated pages, and frequently asked topics with no page. It files proposals and reminders. It does not edit pages.
- **Treat the knowledge base as an attack surface.** Agents with tools read it, so who may write to which space, and what imported content may become canonical, are security decisions.
- **Bulk reads are exports.** An agent that reads every page it can see has exported them. Limit bulk reads per grant and record them in the audit log.
- **Plan for a model change.** Embedding and answering models will be replaced. Keep the ability to rebuild every derived store from the pages, and a set of real questions with known answers to check the result.
- **The numbers to watch**: searches that found nothing, the delay from an edit to its being searchable, time to review a proposal, the share of pages past their review date, and the share of agent answers that cite a reviewed, current page.
