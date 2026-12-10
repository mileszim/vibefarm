---
title: A secret pasted into a page reaches every agent that reads it
summary: A knowledge base copies what it is given into indexes, passage stores, embedding services and the context and logs of every agent that reads it. Scan every save, proposal and note for credentials before storing it, and be able to remove a secret from history.
applies_to:
  - recipes/knowledge-base
level: should
---

## Scenario

An engineer writing a runbook pastes a working database connection string, password included, so the steps can be copied. Or an agent saves a note with the output of a command, which included an API token from its environment.

The page is searchable by the whole company. It is split into passages and sent to an embedding service, retrieved into agents' contexts, and quoted in their logs and transcripts. Deleting the line a week later removes it from the current page, but not from earlier revisions or from any of the places it was copied to.

## Expected behavior

- Every save, proposal and note is scanned for credentials before it is stored or indexed: keys with known formats, private keys, connection strings with passwords, and long random-looking values next to words such as "password", "secret" or "token".
- A detected secret blocks the save, or is replaced with a placeholder, with a message saying why and pointing to where secrets belong instead, referenced by name.
- Agent writes that contain a detected secret are refused with a reason, never stored as they are.
- When a secret is found in existing content, the page's owner is told to rotate it, and it is removed from every revision, passage, cache and export, not only the current revision. This is the one case where history is changed, and it is recorded in the audit log.

## Why it matters

A secret that reached the knowledge base has been disclosed to everyone and everything that reads it, and has to be rotated. Scanning at the moment of writing is the only point where it can be stopped cheaply.

## How to verify

- Save a page containing a test credential in a known format. The save is blocked or the value replaced, and no revision, passage or index contains it.
- Send the same content as an agent's proposal and as a note. Both are refused with a reason.
- Remove a secret from a page's history. It is gone from every revision and passage, and the removal is in the audit log.
