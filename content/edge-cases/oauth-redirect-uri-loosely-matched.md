---
title: An authorization code is sent to a redirect URI that only resembles the registered one
summary: Matching redirect URIs by prefix, wildcard or host lets an attacker receive a person's authorization code at an address they control. Redirect URIs must match a registered value exactly, and an invalid one must never be redirected to.
status: draft
tags: [oauth, redirects, account-takeover]
sources:
  - title: "RFC 9700: Best Current Practice for OAuth 2.0 Security, section 4.1"
    url: https://www.rfc-editor.org/rfc/rfc9700
    note: Insufficient redirect URI validation, and why exact matching is required.
applies_to:
  - components/oauth
level: must
---

## Scenario

A client registered `https://app.example.com/` as its redirect URI. The authorization server checks that the requested redirect URI starts with a registered one. An attacker builds an authorization link that sends the person back to `https://app.example.com/logout?next=https://attacker.example`, a page on the same site that forwards visitors anywhere. The person signs in and approves the client they recognise. The code arrives at the logout page, which forwards the browser, with the code still in the address, to the attacker.

Loose matching shows up in several forms:

- A wildcard such as `https://*.example.com/callback` was registered, and some subdomains of `example.com` host content other people control.
- The redirect URI is checked at the authorization step and not again when the code is exchanged, so a code obtained one way is redeemed another.
- An authorization request with an invalid redirect URI still redirects there, to report the error. The authorization server has become an open redirector, carrying your domain's credibility in phishing links.
- A localhost redirect such as `http://localhost:8080/callback` is accepted for a client that identifies itself by a web address. Proving control of the web address says nothing about which program on the person's machine is listening on that port.

## Expected behavior

- The redirect URI in the request is compared as an exact string with the client's registered URIs. No prefixes, no wildcards, no normalisation that could make two different addresses equal.
- The only variation allowed is the port of a loopback IP address, `127.0.0.1` or `[::1]`, for native apps.
- The token request must carry the same redirect URI as the authorization request, and the code is refused otherwise.
- An invalid or unregistered redirect URI produces an error page on the authorization server. Nothing is redirected.
- When a client's redirect goes to localhost, or to a host different from the client's own domain, the consent screen shows that host and warns about it.

## Why it matters

The code is what the client exchanges for tokens. Whoever receives it gets the access the person just approved, and the person saw a genuine consent screen for an application they trust. Nothing looks wrong to them at any point.

## How to verify

- Request authorization with the registered URI plus an extra path segment, an extra query parameter, and a different subdomain. All three are refused, and none of them redirects.
- Request authorization with an unregistered URI. The authorization server shows an error and does not redirect.
- Get a code with one redirect URI and redeem it with another. The token request fails.
- For a native client registered with `http://127.0.0.1/callback`, use a different port. It succeeds. Use `localhost` instead of `127.0.0.1`. It fails unless `localhost` was registered.
