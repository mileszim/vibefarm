---
title: A newly registered client gets access without the person being asked
summary: When consent is remembered for the wrong thing, such as a client's name, a person, or another service's client ID, a client nobody has approved can receive access silently. Consent must be stored per person and per client ID, and asked for before any redirect to another service.
status: draft
tags: [oauth, consent, account-takeover]
sources:
  - title: "Model Context Protocol, Security Best Practices: Confused Deputy Problem"
    url: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
    note: The proxy form of this attack, with the consent flow and cookie settings that prevent it.
applies_to:
  - components/oauth
level: must
when: clients can register themselves, or your service sends people on to another service's authorization server under a single client ID of its own
---

## Scenario

A service connects AI assistants to a third-party API. It runs its own authorization server, where any assistant can register, and behind that it holds one client ID of its own at the third party. Ada connects her assistant once. She approves your service at the third party, and the third party remembers that, in a cookie, for your client ID.

An attacker registers a new client with your service, giving their own server as its redirect URI, and sends Ada an authorization link for that client. Your service sends her browser straight on to the third party. The third party sees your familiar client ID and the cookie, skips its consent screen, and returns a code to your service. Your service issues its own code to the attacker's redirect URI. The attacker now has access to Ada's account at the third party, and Ada saw nothing but a few redirects.

Simpler forms of the same mistake, with no third party involved:

- Consent is remembered by client name, so a new client called "Claude" or "Cursor" inherits the approval given to the real one.
- Consent is remembered per person, not per client: "Ada has approved access before", so any client is let through.
- A "trusted, skip consent" flag is set on any client registered from a familiar domain.

## Expected behavior

- Consent is stored per person, per client ID, and per set of scopes. A client ID that a person has not approved, or that asks for more than it was given, shows the consent screen.
- A service that forwards people to another authorization server shows its own consent screen first, before forwarding, and only then uses its own client ID at the third party.
- The consent screen shows the client's name as a claim, not a fact, along with the host it will redirect to.
- The consent form is protected against cross-site requests (a `state` value tied to the person's session, checked when the form is submitted) and against being framed by another site.
- Cookies that record consent are specific to your service: `__Host-` prefix, Secure, HttpOnly, SameSite=Lax.
- Skipping consent is reserved for first-party clients you registered yourself, by client ID.

## Why it matters

Consent is the only point where the person can tell an application they meant to connect from one they did not. When it is skipped for a client they never saw, the attack needs nothing from them but a click on a link.

## How to verify

- As a person who has already approved client A, start authorization for a newly registered client B with the same name. The consent screen appears.
- With the forwarding setup, start authorization for a new client while holding the third party's consent cookie. Your consent screen appears before any redirect to the third party.
- Submit the consent form without a valid `state`, or from a page on another origin. It is refused.
- Load the consent page inside a frame on another site. The browser refuses to display it.
