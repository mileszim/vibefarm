---
title: Two people end up with two direct conversations
summary: A direct conversation must be unique for its set of participants, enforced by a database constraint, or simultaneous first messages create two conversations that each person sees half of.
applies_to:
  - recipes/team-messaging
level: must
---

## Scenario

Ana and Ben have never messaged each other. A meeting ends and both open a direct message to the other at the same moment. Each client asks "is there a conversation between us?", gets "no", and creates one. Now there are two. Ana writes in one, Ben in the other, and depending on which the interface picks, each sees an empty conversation or only their own messages.

The same happens with one person on two devices, with a double-click, and with a retried create request.

Related cases that need a decision: a conversation with yourself, and whether a group conversation with the same set of people as an existing one is the same conversation.

## Expected behavior

- Each direct conversation stores a canonical key derived from its participants, such as the sorted member IDs joined together, with a unique constraint.
- "Open a direct message" is a get-or-create operation: insert, and on a uniqueness conflict return the existing conversation.
- The key is built the same way regardless of who initiates.
- A conversation with only yourself is either supported as a notes space, with a key of one ID, or rejected. It does not fail in an undefined way.
- For group direct messages, the rule is explicit: either the same set of people always maps to the same conversation, or groups are created with their own identity like small private channels.
- If someone is added to a group direct message, the rule says whether this creates a new conversation. Usually it does, so the newcomer cannot read earlier history.

## Why it matters

Once duplicates exist they have to be merged, which means interleaving two histories and reconciling read state. A unique constraint on day one costs one column.

## How to verify

- Call "open direct message" for the same pair from both sides concurrently, many times. Exactly one conversation exists.
- Open as A to B, then as B to A. The same conversation ID is returned.
- Open a direct message to yourself. The result matches the documented decision.
