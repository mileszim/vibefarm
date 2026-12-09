---
title: A file link keeps working after access is removed
summary: File URLs must be short-lived and issued only after a permission check on the parent record, so that losing access to the record means losing access to its files.
applies_to:
  - components/file-attachments
  - components/access-control
level: must
---

## Scenario

A contract is uploaded to a private channel. The file's URL is long and unguessable, and permanent. A member copies it into a document, or simply still has it in their browser history. They are later removed from the channel, or leave the company. The URL still returns the file, to them and to anyone they forward it to. Deleting the message does not help either, because the object in storage was never removed.

## Expected behavior

- The URL the application exposes for a file is an application route that checks the requester's access to the parent record on every request.
- On success it redirects to a storage URL signed to expire within minutes.
- Signed URLs are never stored in message bodies, caches shared between people, or realtime events that reach other users. Clients request a fresh one when displaying the file.
- Deleting the parent record makes the application route fail at once, and removes the stored object within the retention window.
- Any content delivery network in front of storage does not cache beyond the signature's lifetime, and does not serve a cached copy to a request without a valid signature.

## Why it matters

An unguessable URL is a password that cannot be changed and is shared with everyone who ever saw the file. Files are also where the most sensitive material lives: contracts, payroll exports, screenshots with credentials.

## How to verify

- Fetch a file's application URL as a non-member. Access is denied in the same way as for a file that does not exist.
- Obtain a signed URL as a member, wait past its expiry, fetch again. It fails.
- Remove a member, then request the file as them. Denied.
- Delete the message and request the file as a current member. Denied.
