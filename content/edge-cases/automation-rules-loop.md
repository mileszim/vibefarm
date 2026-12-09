---
title: Automation rules trigger each other without end
summary: When automation rules or two-way syncs react to changes, including their own, one edit can start a loop that rewrites an issue thousands of times. Every change needs to record its origin, writes that change nothing must do nothing, and rules need limits.
status: draft
tags: [automation, integrations, issues]
applies_to:
  - recipes/issue-tracker
level: should
when: people can define automation rules, or issues sync both ways with another system such as source control or another tracker
---

## Scenario

Someone creates a rule: "when an issue is updated, set the field Last touched to now". Setting the field is an update, which triggers the rule, which sets the field again. Overnight the issue gathers 40,000 activity entries, and every watcher gets notified.

Other loops are less obvious:

- Two rules written months apart by different teams. One raises customer-reported issues from High to Urgent. The other says nothing in the backlog may be Urgent, and lowers it to High. A customer-reported issue in the backlog flips between the two for ever, and every flip is a real change. Each rule is reasonable on its own.
- A two-way sync with issues in a source control host. The tracker writes a title change to the remote. The remote sends a webhook saying the issue was edited, and the tracker applies it as a new change, which it syncs back. The two systems normalise whitespace differently, so the values never settle.
- A rule that posts to chat whenever an issue closes runs 340 times when someone bulk-closes 340 issues.

## Expected behavior

- Every change records its origin: a person, an integration, or a rule. For a rule, it records which rule and which change triggered it.
- A write that does not change the stored value does nothing: no activity entry, no event, nothing for a rule to react to.
- By default, rules do not trigger on changes made by rules. Where chaining is allowed, a chain stops at a depth limit, such as ten.
- Each rule is rate-limited per issue and overall. A rule that exceeds its limit is paused, and its owner is told which issue set it off.
- A two-way sync recognises the echo of its own write. It remembers what it last wrote, or the remote's version after that write, and does not apply an incoming change equal to it. Both sides compare values after the same normalisation.
- Notifications caused by rules are collapsed the same way as bulk changes. See [A bulk change sends a notification for every issue](/edge-cases/bulk-change-notification-flood).

## Why it matters

Loops do their damage quickly and often out of hours: activity histories buried under thousands of meaningless entries, notification floods, exhausted rate limits at the other system, and syncs that disable themselves. They usually start from two reasonable rules that nobody looked at together.

## How to verify

- Create a rule that updates a field whenever an issue is updated. Edit an issue once. The rule runs once, and the issue has exactly two new activity entries.
- Create two rules that each trigger the other, with chaining allowed. Edit an issue once. The chain stops at the depth limit, the rules are paused, and their owner is told.
- With a two-way sync, change a title on one side. The other side changes once, and no further updates follow in the next few minutes.
- Save an issue without changing anything. No activity entry, no webhook event, and no rule runs.
