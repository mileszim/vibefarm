---
title: OAuth authorization
summary: Letting other applications act for a person with access the person approved, instead of their password. Running the approval flow, issuing scoped, short-lived tokens bound to one service, and checking each token's issuer, audience and scope on every request.
status: draft
tags: [security, oauth, authorization, tokens, integrations]
sources:
  - title: "The OAuth 2.1 Authorization Framework (IETF draft)"
    url: https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/
    note: OAuth 2.0 with the lessons folded in. PKCE for every client, exact redirect URI matching, no implicit or password grants.
  - title: "RFC 9700: Best Current Practice for OAuth 2.0 Security"
    url: https://www.rfc-editor.org/rfc/rfc9700
  - title: "RFC 8707: Resource Indicators for OAuth 2.0"
    url: https://www.rfc-editor.org/rfc/rfc8707
    note: How a client asks for a token meant for one specific service.
  - title: "RFC 9728: OAuth 2.0 Protected Resource Metadata"
    url: https://www.rfc-editor.org/rfc/rfc9728
    note: How a service tells clients which authorization server issues its tokens.
uses:
  - ref: components/authentication
    need: required
    note: The approval step signs the person in with the application's own sign-in. OAuth adds a consent step and tokens for other applications; it does not replace sign-in.
  - ref: components/access-control
    need: required
    note: A token can do only what its scopes allow and what its person may do right now. It never grants more than the person has, and it loses access when they do.
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: Record consents, revocations, reuse of refresh tokens and rejected tokens, with the person and the client application. Never record the tokens themselves.
---

## What it does

Lets another application, such as an AI assistant, a mobile app or an integration, act for a person without ever seeing their password. The person signs in to your application, sees which application is asking and for what, and approves. The other application receives an access token limited to what was approved. It presents the token on every request, and the person can revoke it later.

There are two roles. They can be one service or two:

- **The authorization server** signs the person in, asks for consent, and issues access tokens and refresh tokens.
- **The resource server** is your API, or your MCP server. It accepts requests that carry an access token, and checks the token on each one.

Many teams use a hosted authorization server, or the identity provider they already run, and build only the resource server's checks. Both sides are covered here.

## Behavior

The authorization server:

- **Follows OAuth 2.1.** The authorization code flow, with PKCE using the S256 method, for every client, including clients that have a secret. No implicit flow and no password grant.
- **Redirect URIs match exactly**, as strings, against the ones registered for the client. No wildcards, no prefix matching. The one exception is a loopback address such as `http://127.0.0.1` for a desktop app, where the port may vary. See [An authorization code is sent to a redirect URI that only resembles the registered one](/edge-cases/oauth-redirect-uri-loosely-matched).
- **Consent names the client and what it gets.** The consent screen shows the client's name, the host the person will be sent back to, and the scopes in plain language. Consent is stored per person, per client ID. A new client ID asks again, even when it claims a familiar name. See [A newly registered client gets access without the person being asked](/edge-cases/oauth-consent-skipped-for-new-client).
- **Clients are known in one of three ways.** Registered in advance by an administrator; identified by an HTTPS URL they control, which serves their name and redirect URIs (a client ID metadata document); or registered by an API call (dynamic client registration), which is the least trustworthy and is being phased out by MCP. Whenever a client's name was not checked by a person, the consent screen carries the weight.
- **Tokens are bound to one service.** The client names the service the token is for (a resource indicator), and the token carries it as its audience.
- **Access tokens are short-lived**, from minutes to an hour. Refresh tokens held by clients without a secret, such as desktop apps, command-line tools and browser apps, are rotated: each use returns a new refresh token and retires the old one. A retired refresh token used again means two parties hold it, so the whole grant is revoked.
- **Authorization codes** are single-use, expire within minutes, and only work with the client, redirect URI and PKCE verifier they were issued for. A second attempt to use a code revokes the tokens issued from it.
- **The authorization response names its issuer** (the `iss` parameter), so a client that talks to several authorization servers can tell which one answered.
- **Metadata is published** at the standard well-known address: the endpoints, the supported scopes, and the supported PKCE methods.
- **Grants can be revoked.** A person can see every application with access and revoke any of them. Revoking ends the refresh token at once, and the access token within its short lifetime. Deactivating the account revokes everything. See [A deactivated account leaves live access behind](/edge-cases/deactivated-user-loose-ends).

The resource server:

- **Checks every token on every request**: the signature or an introspection call, the expiry, the issuer, the scope needed for the operation, and that the audience is this service. A token that is genuine but was issued for another service is refused. See [An access token issued for another service is accepted](/edge-cases/oauth-token-for-another-audience-accepted).
- **Never passes the token on.** When it calls another API for the person, it uses a credential issued for that API, never the token it received.
- **Combines scope and permission.** What a request may do is what the token's scopes allow and the person may do now, checked through the same [access control](/components/access-control) as every other path.
- **Says what is missing.** A missing or invalid token gets 401 with a `WWW-Authenticate` header that points at the service's protected resource metadata, which names its authorization server. A token without the needed scope gets 403 with `error="insufficient_scope"` and the scope required, so the client can ask the person for more.
- **Accepts tokens only in the Authorization header**, never in a URL, where logs and browser history keep them.

## Decisions

- **Run an authorization server, or use one.** A correct authorization server is real work. If the organisation already has an identity provider, it can usually issue the tokens, and you build only the resource server's checks. Otherwise use a maintained library or a hosted provider.
- **Self-contained or opaque tokens.** Signed self-contained tokens such as JWTs are checked without a database call and cannot be withdrawn before they expire, so keep them short. Opaque tokens need a lookup on every request and can be revoked at once.
- **Which clients may register.** Only ones you approve, any client identified by a URL it controls, or anyone at all. Open registration is what lets assistants and tools connect without setup. It puts all the weight on the consent screen.
- **The scopes.** A few coarse scopes people understand, such as "read your issues" and "create and change issues", work better than fine-grained ones nobody reads. Separate reading from writing at least. Avoid a scope that means everything.
- **Lifetimes.** For access tokens, refresh tokens, and grants that go unused for months.
- **Organisation controls.** Companies ask to restrict which applications their members may approve. That is an administrator setting checked at consent time.

## Operating it

- Give people a page listing every application with access, what it can do and when it was last used, with a revoke button. Give administrators the same view across the organisation.
- Log consents, revocations, reuse of refresh tokens and rejected tokens by reason: expired, wrong audience, bad signature, missing scope. A rise in wrong-audience tokens is either a misconfigured client or someone replaying tokens taken from somewhere else.
- Rotate signing keys on a schedule. Publish the new public key before signing with it, and keep the old one published until tokens signed with it have expired.
- Once registration is open, expect clients you have never heard of in the consent logs. Watch for names that imitate well-known applications.
