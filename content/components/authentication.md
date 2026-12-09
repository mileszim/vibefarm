---
title: Authentication
summary: Establishing who is making each request. Signing people in with a password, an emailed link or their organisation's identity provider, keeping them signed in with sessions they can see and end, and giving scripts tokens of their own.
status: draft
tags: [security, authentication, sessions, identity]
sources:
  - title: "OWASP Cheat Sheet Series: Authentication"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
  - title: "OWASP Cheat Sheet Series: Session Management"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
  - title: "OWASP Cheat Sheet Series: Password Storage"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
    note: Current recommended hashing algorithms and their parameters.
  - title: "NIST SP 800-63B: Authentication and Authenticator Management"
    url: https://pages.nist.gov/800-63-4/sp800-63b.html
    note: Evidence-based password rules, such as length over complexity, no forced rotation and checking against breached passwords.
uses:
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: Record sign-ins, failed sign-ins, changes to the password, email address or second factor, token creation and session revocation. Never record the password, the token or the link itself.
---

## What it does

Answers "who is making this request?", so that [access control](/components/access-control) can answer "may they do this?". It covers four things:

- **Proving identity at sign-in**: a password, a one-time link or code sent by email, a passkey, or a redirect to an identity provider the organisation already uses, through OpenID Connect or SAML.
- **Staying signed in**: a session that lasts across requests and days, on several devices at once.
- **Getting back in**: password reset and recovery of a lost second factor.
- **Credentials for machines**: API tokens for scripts and integrations.

All four end in the same place: a request belongs to one known, active account, or it is anonymous. Nothing downstream should care which method was used.

## Behavior

- **Use maintained libraries for the cryptography and the protocols.** Hash passwords with an algorithm built for it, such as Argon2id, scrypt or bcrypt, never with a general-purpose hash such as SHA-256. Validate OpenID Connect tokens and SAML assertions with a maintained library. Signature checking is where home-made code fails.
- **Sessions are rows on the server.** The browser holds a long random identifier. The server holds the account, when the session started, when it was last used, when it expires, which device it is, and whether it was revoked. That row is what makes "sign out everywhere", deactivation and a list of your devices possible. Self-contained signed tokens such as JWTs cannot be withdrawn before they expire. If you use them, keep their lifetime to minutes and pair them with a refresh token that is checked against a row on the server.
- **Browser sessions live in a cookie** marked HttpOnly, Secure and SameSite=Lax, never in local storage, where any injected script can read them. Requests that change state check the Origin header or carry an anti-forgery token, so another site cannot make them on the person's behalf.
- **Issue a new session identifier at sign-in** and whenever privilege changes, such as after a second factor is completed. An identifier that existed before sign-in may have been planted by someone else.
- **Two expiries.** An idle timeout, such as two to four weeks for a tool used daily, and an absolute lifetime after which the person signs in again regardless. Check both on every request, together with whether the account is still active.
- **Do not reveal who has an account.** A failed sign-in, a password reset request and a sign-up give the same response, in about the same time, whether or not the address is registered. Tell the owner of the address by email instead, for example "someone tried to create an account with this address".
- **Slow guessing down without locking people out.** Limit failed attempts per account and per source address, with growing delays. A hard lockout after five failures lets anyone lock anyone out.
- **Passwords**: require length rather than mixtures of character types, allow long passphrases and pasting from password managers, check new passwords against lists of breached passwords, and do not force periodic changes.
- **Links and codes sent by email are single-use, short-lived and stored hashed.** See [A password reset link can be stolen or used twice](/edge-cases/password-reset-link-stolen-or-reused).
- **Sensitive changes need fresh proof.** Changing the password, the email address or the second factor asks for the password or second factor again, even inside a valid session, and tells the previous email address, with a way to undo. A new email address is confirmed before it replaces the old one.
- **Changing the password ends other sessions.** See [Changing a password leaves other sessions signed in](/edge-cases/password-change-leaves-sessions-signed-in).
- **Accounts from an identity provider are matched by issuer and subject**, the provider's stable identifier for the person, never by email address alone. See [A single sign-on login takes over an account with the same email](/edge-cases/sso-sign-in-matched-by-email).
- **API tokens** are random, shown once, stored hashed, and carry a recognisable prefix so that secret scanners can find leaked ones. Each has an expiry, a last-used time and an owner. They stop working when the owning account is deactivated, so integrations that must outlive one person belong to a service account that administrators own.
- **Second factors**: authenticator apps and passkeys. Text messages are better than nothing and the weakest option. Issue recovery codes when a second factor is set up.

## Decisions

- **Write it, use a library, or use a hosted provider.** A library keeps accounts in your own database. A hosted identity provider takes on password storage, second factors and enterprise single sign-on, in exchange for a dependency on its uptime and pricing. For an internal tool at a company that already runs Google Workspace, Microsoft Entra ID or Okta, signing in only through that provider means storing no passwords at all.
- **Which methods.** Each method is another way in and another recovery path to secure. One or two is plenty: email links plus single sign-on, or passwords plus passkeys.
- **Who can sign up.** Anyone, invitation only, or anyone with a verified address at the organisation's own domain.
- **How long sessions last.** Long sessions are convenient and widen the window for a stolen laptop or cookie. Regulated organisations often require short idle timeouts.
- **Whether single sign-on is enforced.** Once an organisation turns it on, can its members still sign in with passwords? Usually not, apart from one break-glass owner account for when the provider is down or misconfigured.
- **How people are removed.** With single sign-on, removing someone at the provider stops new sign-ins but not the sessions they already have. Either accept that sessions run out, keep them short, or receive deprovisioning events from the provider (SCIM) and run the same deactivation as an administrator would. See [A deactivated account leaves live access behind](/edge-cases/deactivated-user-loose-ends).

## Operating it

- Watch failed sign-ins per account and per source address. A broad rise across many accounts is credential stuffing with passwords leaked from other sites.
- Decide before the first request how someone who lost their second factor gets back in, and who may approve it. Talking a support person into resetting a second factor is one of the most common ways accounts are taken over.
- Sign-in and reset emails that land in spam lock people out. Monitor their delivery separately from other email.
- Never log passwords, session identifiers, tokens, reset links, or the bodies of sign-in requests. Check the logs of proxies, load balancers and error trackers too: they record URLs, and emailed links carry tokens in the URL.
- Show people their active sessions and API tokens, with device, approximate location and last use, and a way to end each one. It lets them answer "has someone else got into my account?" without asking support.
