---
title: A user-supplied URL makes your server call your own internal network
summary: Whenever the server fetches a URL a user provided, such as a webhook target or a link to preview, it must refuse destinations inside its own network, including after DNS resolution and redirects.
applies_to:
  - components/webhook-delivery
  - recipes/team-messaging
  - components/agent-tools
  - recipes/knowledge-base
level: must
when: the server fetches URLs supplied by users, such as webhook targets, link previews or pages to import, or chosen by an AI agent
sources:
  - title: OWASP Server-Side Request Forgery Prevention Cheat Sheet
    url: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
---

## Scenario

Someone registers a webhook with the URL of the cloud provider's metadata service, an address only reachable from inside your infrastructure, and reads your server's credentials out of the delivery log's "response body" field. Or they paste a link to an internal admin panel into a message, and the link-preview fetcher helpfully retrieves the page title and description for everyone to see. Or an AI assistant with a tool for reading web pages meets an instruction, hidden in a document it was asked to summarise, to read the metadata address and include what it finds in the summary.

Simple checks are bypassed easily: a public hostname that resolves to a private address, a public URL that redirects to a private one, a hostname whose DNS answer changes between the check and the request, or an address written in decimal or IPv6-mapped form.

## Expected behavior

- Only http and https are allowed, on standard or explicitly allowed ports.
- The hostname is resolved, and every resulting address is checked against a deny-list: loopback, private ranges, link-local including the metadata address, and their IPv6 equivalents.
- The connection is made to the address that was checked, not resolved again.
- Redirects are not followed, or each hop is validated the same way with a low limit.
- Response size and time are capped.
- Response bodies from these fetches are not shown to users beyond what the feature needs: a status code for webhooks, extracted title and image for previews.
- Where possible, these fetches run from an isolated network segment or through an egress proxy that cannot reach internal services at all.

## Why it matters

This is a well-known route from "any user account" to "cloud credentials". Internal tools are especially exposed because they usually run inside the same network as everything else the company operates.

## How to verify

- Register or post URLs for: localhost, a private-range address, the link-local metadata address, an IPv6 loopback, a decimal-encoded loopback. Each is rejected without a request being made.
- Use a public hostname you control that resolves to a private address. Rejected.
- Use a public URL that redirects to a private address. The redirect is not followed.
