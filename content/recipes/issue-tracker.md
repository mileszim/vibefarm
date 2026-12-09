---
title: Issue tracker
summary: Tracking a team's work as issues that move through a workflow, with assignees, priorities, labels, comments, a backlog, boards and search. The kind of tool usually bought as Jira, Linear or GitHub Issues.
status: draft
tags: [project-management, collaboration, workflow]
uses:
  - ref: components/authentication
    need: required
    note: Scripts, CI pipelines and other tools change issues as often as people do, so API tokens are needed from the first day. A token stops working when its owner is deactivated, so integrations that must outlive one person run as a service account.
  - ref: components/access-control
    need: required
    note: Permission comes from the project an issue is in now. Issues move between projects, so comments, attachments, history, links from other issues and search results all follow the issue's current project, not the one it was created in.
  - ref: components/notifications
    need: required
    note: People hear about an issue because of how they relate to it, as assignee, reporter, watcher or someone mentioned. A bulk edit is one action by one person, and each person it affects should get one notification about it.
  - ref: components/full-text-search
    need: recommended
    note: Most finding is done with filters on status, assignee and label, which are ordinary database queries. Text search covers titles, descriptions and comments, filtered by each issue's current project.
  - ref: components/file-attachments
    need: recommended
    note: Screenshots and logs pasted into descriptions and comments. An attachment has the visibility of its issue, including after the issue moves to a more restricted project.
  - ref: components/realtime-delivery
    need: recommended
    note: A board that several people watch during a planning meeting is out of date within minutes without it, and out-of-date boards are where conflicting edits come from. A small team can start by refreshing when the window regains focus.
  - ref: components/webhook-delivery
    need: optional
    when: other tools need to react to changes, such as chat, CI or deployment tooling
    note: Send one event per issue changed, with each changed field's old and new value. Integrations nearly always care about transitions, such as "moved to Done", rather than snapshots.
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: The audit log is for administrators and records permission changes, project moves, deletions, exports and workflow changes. It is separate from each issue's activity history, which everyone who can see the issue reads.
  - ref: patterns/optimistic-concurrency
    need: required
    note: Edits are sent as changes to individual fields, so a status change and a title edit never collide. Descriptions and other long text are saved with a version check.
  - ref: patterns/fractional-indexing
    need: required
    note: Backlog order and board column order are arranged by hand. Moving a card writes one row.
  - ref: patterns/event-sequencing
    need: required
    note: Issue numbers come from a counter per project, incremented in the same transaction that creates the issue. Each issue's activity history is ordered by its own sequence.
  - ref: patterns/idempotency-keys
    need: required
    note: Issues are created by forms, email, monitoring alerts and integrations, all of which retry. An alert delivered twice must not open two incidents.
  - ref: patterns/cursor-pagination
    need: required
    note: Issue lists are sorted by any field and change while being paged. The cursor is the sort value followed by the issue ID.
  - ref: patterns/soft-deletion
    need: recommended
    note: A deleted issue keeps its number reserved, and links to it show that it was deleted instead of breaking or pointing at another issue.
---

## What you are building

A shared, agreed list of a team's work. Each issue is something to do or something wrong, with an owner, a state and a conversation. Issues belong to projects, are arranged into a backlog and onto boards, and move from "to do" to "done" through a workflow the team chose.

The hard part is not storing issues. It is that the tracker becomes the record of what a team has committed to, and everyone changes it at once. Five people drag cards on the same board in a planning meeting, an integration closes issues as code is merged, and someone runs a bulk edit on three hundred issues. Changes must not overwrite each other, the history of who changed what must be complete enough to settle arguments, and the right people, and only they, need to hear about each change.

## Core capabilities

Baseline, even for one team:

- **Issues** with a title, a description, a status, an assignee, a reporter, a priority, labels, and a short key such as `WEB-142` that people say out loud, paste into commit messages and remember.
- **Projects** that group issues and own their numbering, workflow and permissions.
- **A workflow**: the statuses an issue can be in, each belonging to a category the software understands (not started, in progress, done, cancelled), so that boards and reports work whatever a team names its statuses.
- **Comments** with mentions, and an **activity history** on every issue: each change, by whom, when, from what to what.
- **Lists** with filters and sorting, and saved views such as "my open issues" or "bugs reported this week".
- **A backlog** arranged by hand in priority order, and **a board** with a column per status.
- **Notifications** for assignment, mentions, and changes to issues a person watches.
- **Relations between issues**: blocks, duplicates, relates to, and parent and sub-issue.

Usually wanted soon after:

- **Cycles or sprints** and **milestones or releases**, each with dates and the issues planned for it.
- **Estimates** and simple charts, such as what was completed this cycle and what was added to it after it started.
- **Templates** for common kinds of issue, such as bug reports.
- **Source control integration**: an issue key in a commit message or pull request links the two, and merging can close the issue.
- **Creating issues from elsewhere**: an email address per project, a form, an alert from monitoring, a message in chat.
- **Bulk editing**, **import** from a spreadsheet or another tracker, and **export**.

Only when the organisation is bigger:

- Custom fields, a different workflow per project, rules about who may move an issue to which status, automation rules, guest access for customers or contractors, roadmaps across projects, time tracking, an audit log.

## Data model

Names are illustrative. The relationships and invariants are what matter.

- **Project** has a short key such as `WEB`, a counter for issue numbers, a workflow, and members with roles.
- **Issue** belongs to one project and has a number within it, a title, a description, a status, an assignee, a reporter, a priority, a rank for manual ordering, a version, created and updated times, and a deleted-at time. Its key is the project key plus its number.
- **Status** belongs to a workflow and has a name, a category and a position. Reports, boards and automation rely on the category; people see the name.
- **Comment** belongs to an issue and has an author, a body, and edited-at and deleted-at times.
- **Activity** belongs to an issue and records one change: who made it, through what (the web app, the API, an integration, an automation rule, an import), the field, its old and new values, when, and a sequence number within the issue. Every change made by one bulk operation carries that operation's ID.
- **Relation** joins two issues with a type. Parent and sub-issue is a column on the child instead, because an issue has at most one parent.
- **Label** belongs to a workspace or a project and is joined to issues.
- **Watcher** joins a person to an issue. Reporters, assignees and commenters are added automatically, and anyone can remove themselves.
- **Key alias** records the keys an issue had before it moved to another project, so links in old commits, chat and documents still find it.

Invariants worth enforcing in the database rather than in application code:

- The pair of project and number is unique, and a number is never handed out twice: not after the issue is deleted, and not after it moves to another project.
- An issue's status belongs to its project's workflow.
- An alias belongs to exactly one issue, forever.
- Activity is only ever appended.

Checked in one place in code, on every write: a parent chain never loops back on itself, and only fields that actually changed produce activity.

## Decisions that shape the design

Ask about these instead of guessing. Each one changes the schema, the permission model or what people see.

- **One workflow for everyone, or one per project?** One shared workflow is far simpler and is enough for most companies of up to a few hundred people. A workflow per project complicates every board, report and bulk edit that spans projects, because "done" is a different status in each.
- **Custom fields?** Teams ask for them within a month. A well-chosen fixed set of fields plus labels covers most requests. If you add them, give each field a definition with a type, and store values so they can be filtered and sorted with an index. Free-form JSON usually cannot be.
- **Who can see what?** Every project open to everyone in the company is the common default for internal tools, and avoids most access-control work. Private projects, guests and issues visible to customers each require the issue's visibility to be checked on every read path, including search, notifications, relations and exports.
- **What happens when an issue moves to another project?** It usually gets a new key, keeps its history, and its old key keeps working through an alias. Decide whether it keeps its status (only if the workflows match), its labels, and watchers who cannot see the new project.
- **Can issues be deleted, or only closed?** Most trackers let only administrators delete issues, and keep deleted issues recoverable for a period.
- **One manual order, or one per board?** A single rank per issue, shared by the backlog and every board, is simplest and what most teams expect. Independent orders need a position per issue per board.
- **Estimates, and in what unit?** Points, hours, sizes, or none. It changes reports more than the schema. Leave it out until a team asks.
- **Automation?** Rules such as "when a pull request is merged, move the issue to Done" are popular, and they add a new kind of actor. Each rule needs its own identity in the activity history, limits, and protection against rules triggering each other.

## What to leave out at small scale

For one team, you can skip these without regret and add them later:

- Custom fields, workflows per project, transition rules and automation rules.
- Sprints, estimates and charts. A sorted backlog and a board answer most of the same questions.
- A separate search engine. Your database's built-in full-text search covers years of issues.
- Realtime updates on every view. Refresh boards on focus and every minute or so, and add realtime when people start working on the same board at the same moment.
- Time tracking, roadmaps and guest access.

Do not skip, at any scale: updates that send only the changed fields, with a version check on long text; a complete activity history written by every path that changes an issue; issue numbers assigned inside the creating transaction; reordering that writes one row; and permission checks that follow an issue when it moves. Stored data and integrations come to depend on each of these, and each is painful to retrofit.

## Operating it

- **The activity history settles disputes.** "Who closed this?" and "when did the due date change?" are everyday questions. Every path that changes an issue writes activity, including the API, integrations, imports, bulk edits and administrators' scripts. A history with gaps is distrusted precisely when someone needs it.
- **Bulk operations and imports cause most of the load and the noise.** Run them as background jobs that report progress, tag their activity with one operation ID, and send one summary notification per person.
- **Integrations act on someone's behalf.** Show both the integration and the person who set it up in the activity history, so that "I didn't change that" can be answered.
- **Expect requests to move a project's issues elsewhere, merge two projects, or change a project's key.** Keep aliases for every old key, so references written outside the tracker keep working.
- **The numbers to watch**: load time of the main issue list and of boards, webhook delivery delay, and failures of integrations that create issues. An alert integration that fails silently means incidents nobody tracked.
- **Exports are security events.** A spreadsheet of every issue in a private project is the easiest way for its contents to leave. Check permission on every exported row, and record the export in the audit log.
