---
title: An access token issued for another service is accepted
summary: A service that checks only a token's signature and expiry accepts tokens that the same authorization server issued for other services, so any application holding one can use it here. Every service must check that it is the token's audience, and never forward tokens it receives.
status: draft
tags: [oauth, tokens, authorization]
sources:
  - title: "Model Context Protocol, Security Best Practices: Token Passthrough"
    url: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
    note: Why an MCP server must not accept, or pass on, tokens that were not issued for it.
applies_to:
  - components/oauth
level: must
---

## Scenario

A company's identity provider issues access tokens for several internal services: the issue tracker's API, the wiki, a reporting tool. Each service checks that a token's signature is valid and that it has not expired. None checks who the token is for.

Someone connects a small, little-trusted reporting app to their account and approves "read reports". The reporting app now holds a token signed by the company's identity provider. It sends that token to the issue tracker's API, which accepts it: right signer, not expired. If the scope names are shared, such as `read`, the app can now read the person's issues too, which they never approved.

The same gap appears in other ways:

- An MCP server receives a token from a client and passes it to a downstream API to save itself an OAuth flow. Any client that can get a token for the downstream API can now call the MCP server, and the downstream API's logs show the client, not the MCP server.
- A token issued for the staging environment works in production, because both trust the same identity provider.
- A service accepts tokens that carry no audience at all.

## Expected behavior

- Every service has an identifier, such as its canonical URL, and refuses any token whose audience does not include that identifier. A token with no audience is refused too.
- The issuer is checked as well, against the one authorization server, or the short list of them, that this service trusts.
- Scopes are interpreted only for tokens meant for this service. A scope called `read` on another service's token means nothing here.
- Separate environments have separate identifiers, so a staging token fails in production.
- A service that calls another API for the person uses a credential issued for that API, obtained through its own grant or a token exchange. It never forwards the token it received.
- Refused tokens get 401 and are logged with the reason, such as "wrong audience".

## Why it matters

Without the audience check, the least trustworthy application that can get any token from your identity provider can use it against every service that trusts that provider. Each new service multiplies the exposure, and nothing in the person's list of approved applications shows it.

## How to verify

- Get a valid token for service A and send it to service B. Service B answers 401.
- Send a token with no audience. It is refused.
- Send a staging token to production. It is refused.
- Read the code of every path where the service calls another API on someone's behalf. None of them sends the incoming token.
