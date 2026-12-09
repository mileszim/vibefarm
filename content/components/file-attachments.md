---
title: File attachments
summary: Letting people attach files to records, storing them outside the database, and serving them back safely to exactly the people allowed to see the record they belong to.
status: draft
tags: [files, uploads, storage, security]
sources:
  - title: OWASP File Upload Cheat Sheet
    url: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
uses:
  - ref: components/access-control
    need: required
    note: A file has no permissions of its own. Access to a file is access to the record it is attached to, checked each time a download link is issued.
---

## What it does

Accepts a file from a person, stores the bytes in object storage, keeps a row describing it, links that row to the thing it is attached to, and later serves the bytes back.

## Behavior

- **Upload directly to storage.** The server issues a short-lived, single-purpose upload URL with a size limit, the client sends the bytes straight to storage, then tells the server it is done. File bytes do not pass through application servers.
- **A file row exists before it is attached.** Upload creates a pending file owned by the uploader. Attaching it to a record is a separate step. Pending files that are never attached are deleted by a scheduled job after a day or so.
- **Downloads go through an authorisation step.** The application checks access to the parent record, then redirects to a short-lived signed URL. Permanent public URLs are not handed out, however unguessable.
- **Uploaded content is untrusted.** Serve it from a separate origin that holds no session cookies, with a content type the server chose rather than one the uploader claimed, and with headers that stop the browser from guessing. Force download for anything that is not a known safe type.
- **The stored name is not the uploaded name.** Storage keys are generated. The original filename is kept as data, cleaned up, and only used in the download header.
- **Limits are enforced by the server and by storage**: size per file, total per workspace, and allowed types when there is a reason to restrict them.
- **Deleting the parent deletes the file**, or schedules it. Decide whether one file can be attached to several records, because that turns deletion into reference counting.

## Decisions

- **Previews and thumbnails.** Generating them means running image and document parsers on untrusted input. Do it in an isolated job with resource limits, or do not do it.
- **Malware scanning.** Usually only needed when files are shared with people outside the organisation, or when a compliance regime asks for it.
- **Retention.** Whether files follow the retention of their parent record, and what happens to storage when a workspace is deleted.

## Operating it

- Track storage used per workspace. Storage is the cost that grows without anyone noticing.
- Compare storage against the file table occasionally and remove objects that have no row.
- If a content delivery network sits in front of storage, make sure it does not cache past the life of the signed URL.
