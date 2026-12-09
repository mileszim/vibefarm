---
title: A handle from one person's tool call works for someone else
summary: When tools keep state between calls, such as drafts, uploads or multi-step operations, the handle they return must be a name, not a key. Every call that uses a handle checks that it belongs to the caller, and handles are opaque and expire.
status: draft
tags: [ai, permissions, identifiers]
sources:
  - title: "Model Context Protocol, Security Best Practices: State Handle Hijacking"
    url: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
applies_to:
  - recipes/mcp-server
level: must
when: tools keep state between calls and hand back an identifier for it
---

## Scenario

An MCP server lets an assistant prepare a report in steps. `create_draft` returns `draft_id: 1043`, and `add_section` and `submit_draft` take that ID. The server looks drafts up by ID alone. A different signed-in person's assistant, or an attacker's script, tries 1042 and 1044 and can read, change and submit other people's drafts.

The same mistake in other shapes:

- The server has no sign-in, and the handle is the only thing identifying a piece of work, but it is short and never expires.
- Handles encode their meaning, such as `org-12-user-88-draft-3`, which invites guessing and parsing.
- Handles never expire. Months later an old handle still submits a half-written draft, and abandoned state piles up in storage.
- An expired handle produces a protocol error, so the model cannot tell what went wrong and keeps retrying the same call.

## Expected behavior

- Handles are random and opaque, with enough randomness that guessing is pointless, such as a version 4 UUID.
- The state behind a handle records its owner. Every call that uses a handle checks, against the caller's current identity and permissions, that the caller may use it. Possessing the handle is never enough.
- Unknown, expired and not-yours handles all get the same tool error, such as "this draft does not exist or has expired; create a new one with create_draft", so the model can recover and nothing about other people's state is revealed.
- The creating tool's description states the lifetime, such as "drafts expire after 24 hours without changes", so the model knows before it relies on it.
- Expired state is deleted on schedule.
- On a server without sign-in, the handle is the only credential: long, random, short-lived, and never written to logs.

## Why it matters

The current protocol revision has no sessions, so handles are the normal way for tools to carry work across calls. A handle checked only for existence is a credential anyone can guess or copy, and the content behind it, such as drafts, uploaded files and half-finished operations, is often exactly what should stay private.

## How to verify

- Create a draft as person A. Use its handle as person B. The result is the not-found-or-expired error.
- Try handles next to a real one, or with one character changed. All get the same error.
- Let a handle pass its stated lifetime and use it. The tool error says it expired and names the tool that creates a new one.
- After the cleanup job has run, check that expired state is gone from storage.
