---
title: The agent refers to records that do not exist
summary: Models write plausible identifiers, links, figures and claims of success that are not backed by anything. References in answers must be built from records the agent retrieved, and what the agent did must be shown from the run's own record of its steps.
status: draft
tags: [ai, agents, accuracy]
applies_to:
  - recipes/in-product-ai-agent
  - components/context-retrieval
level: should
---

## Scenario

A person asks which issues are blocking the release. The agent lists five, with keys and links. Three are right. WEB-1432 does not exist, and the link for WEB-1289 goes to an unrelated issue, because the model wrote the keys to fit the pattern rather than copying them from a result. The person forwards the list to their manager.

Other forms:

- The agent quotes a figure from a report that is not in the report.
- The agent invents the name of a setting and tells the person where to find it in the interface.
- The agent says "I've updated the issue" when the tool call failed, or was never made.

## Expected behavior

- References to records come from data the agent retrieved. The model refers to records by IDs it was given, and the application turns each into a link with the record's current title, after checking the person can see it.
- A reference to an ID the run never retrieved, or one that does not exist or that the person cannot see, is shown as unverified or removed, not as a link.
- What the agent did is shown from the run's own record of its steps. The interface shows completed and failed steps itself, so "I've updated the issue" is never the only evidence.
- Answers that rest on data show which records they rest on, so the person can check.
- The instructions tell the model to say when it found nothing instead of guessing, and the evaluation set includes questions whose correct answer is "there is none".

## Why it matters

In a product people rely on for facts about their own work, a confident wrong answer is worse than none. A made-up reference that looks like a real one is trusted precisely because it looks like the product's own data.

## How to verify

- Make the model write a record ID that was not in any tool result in the run. It is not shown as a link.
- Make a change tool fail, and have the model claim success anyway. The interface shows the step as failed.
- Ask about something that does not exist in the data. The answer says it was not found.
