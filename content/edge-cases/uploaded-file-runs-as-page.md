---
title: An uploaded file executes as a web page on your domain
summary: Files uploaded by users must be served from a separate origin with a server-chosen content type and a download disposition, or an uploaded HTML or SVG file can run scripts as the person viewing it.
applies_to:
  - components/file-attachments
level: must
sources:
  - title: OWASP File Upload Cheat Sheet
    url: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
---

## Scenario

Someone uploads a file named report.html, or an SVG image with a script element in it, or a file with a .png name whose bytes are HTML. A colleague clicks it. The browser receives it from the application's own domain, decides it is a document, and runs its script with the colleague's session: it can read their messages, post as them, and send the results elsewhere.

## Expected behavior

- Uploaded files are served from a different origin from the application, one that never receives the application's cookies. A separate registered domain is safest; a subdomain is the minimum.
- The response's content type is chosen by the server from an allow-list. Anything not on the list is served as a generic binary type.
- Responses include a header that disables content-type sniffing, and a content disposition of attachment for everything except types deliberately allowed inline, such as common raster images, audio and video, and PDF.
- SVG and HTML are never served inline from user uploads.
- The stored filename is cleaned: no path separators, no control characters, a bounded length.
- The declared type is checked against the file's leading bytes when it affects how the file is handled.

## Why it matters

This is stored cross-site scripting through the upload feature. In an internal tool it gives any member, or anyone who compromises one account, the ability to act as any other person who opens a file, including administrators.

## How to verify

- Upload an HTML file containing a script and open its URL. The browser downloads it rather than rendering it, and the response's origin differs from the application's.
- Upload HTML bytes with an image filename and content type. It is not rendered as HTML.
- Upload an SVG with an embedded script and view it where images are previewed. The script does not run.
- Inspect response headers for the sniffing protection and the disposition.
