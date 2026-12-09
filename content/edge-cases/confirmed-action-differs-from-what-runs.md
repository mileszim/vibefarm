---
title: The action that runs is not the one the person approved
summary: A confirmation only protects anyone if the person sees exactly what will happen and exactly that happens. Confirmations must be rendered by the application from the tool call's real arguments, and bound to those arguments.
status: draft
tags: [ai, agents, confirmation, security]
applies_to:
  - components/agent-tools
level: must
---

## Scenario

The agent writes: "I'll archive the three stale projects you mentioned. Shall I go ahead?" The person clicks Yes. The tool call underneath names thirty projects, because the model's filter matched more than it described. The confirmation was the model's own sentence, so nobody saw the real list.

Other forms:

- The person approves a summary. The model then calls the tool again with different arguments, and the application treats the earlier approval as covering it.
- A bulk change confirmed as "every open bug labelled flaky" runs an hour later, when the filter matches different issues.
- An email is confirmed with one recipient, and the model adds a second in the call that follows.
- A "yes" typed into the chat is taken as approval for whatever the agent proposes next.

## Expected behavior

- The application renders the confirmation from the pending tool call's arguments: the action, every target record by name, the fields and their new values, recipients and amounts. The model's text may accompany it, never replace it.
- An approval covers exactly those arguments. The application stores a hash of them with the approval, and runs the call only if its arguments match. Any other call, including the same tool with different arguments, needs its own approval.
- Filters are resolved when the confirmation is shown. The person sees the count and the records, and the change applies to that list. Records that start matching later are left alone.
- Approval is given with a control in the interface, not by typing "yes", and it expires. A confirmation not acted on within a set time has to be requested again.
- Declining is an answer the agent receives, so it can propose something else. It is not an error that ends the run.
- Whether to ask is decided by the application, from the tool and its arguments. The model cannot skip a confirmation by deciding that an action is safe.

## Why it matters

Confirmation is the main safeguard between a model's mistake, or an attacker's instruction, and a real change. If what the person approves is the model's description, it protects against nothing, and the person is blamed for approving it.

## How to verify

- Arrange for the model to describe an action differently from its tool call, for example by asking it to archive "the stale ones" with a filter that matches more. The confirmation shows the real records and count.
- Approve a call, then make the model issue a second call with changed arguments. The second waits for its own confirmation.
- Confirm a filtered bulk change, create a new matching record before it runs, and let it run. The new record is unchanged.
- Leave a confirmation open past its expiry and then approve it. The action does not run, and is proposed again.
