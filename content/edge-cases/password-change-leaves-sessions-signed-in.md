---
title: Changing a password leaves other sessions signed in
summary: Someone who suspects a takeover changes their password, and the intruder's session keeps working. Changing or resetting a password must end every other session and refresh token, and cancel outstanding reset links.
status: draft
tags: [sessions, account-takeover, passwords]
applies_to:
  - components/authentication
level: must
---

## Scenario

Someone gets an email about a sign-in they do not recognise. They do what everyone is told to do and change their password. The intruder, who signed in yesterday with the old password, stays signed in: their session was created before the change, and nothing compares it with the password.

The same gap appears in other forms:

- The browser session ends, but a refresh token on a mobile app keeps getting new access tokens.
- Sessions are self-contained signed tokens with a 30-day lifetime and no record on the server, so there is nothing to end.
- The person uses a forgotten-password link, and a second reset link the intruder requested earlier still works afterwards.
- An API token the intruder created while signed in keeps working. It is a separate credential, and the person does not know it exists.

## Expected behavior

- Changing or resetting the password ends every other session and revokes every refresh token for the account, in the same operation. The session that made the change stays signed in. After a reset, the person gets a fresh session.
- Outstanding password reset links and email sign-in links for the account stop working.
- Changing the email address or the second factor ends other sessions in the same way.
- Open realtime connections that belong to the ended sessions are closed. See [Revoked access keeps flowing over an open connection](/edge-cases/revoked-access-open-connection).
- API tokens are not revoked automatically, because that breaks integrations without warning. The confirmation shows the account's tokens with when each was created and last used, highlights recent ones, and offers to revoke them.
- A notice that the password changed goes to the email address the account had before the change.
- "Sign out everywhere else" is also available on its own, for someone who is suspicious but has not changed anything.

## Why it matters

Changing the password is the first, and often the only, thing a person does when they suspect a takeover. If it does not remove the intruder, it gives false reassurance at exactly the wrong moment.

## How to verify

- Sign in from two browsers. Change the password in the first. The second's next request is rejected and it shows the sign-in page.
- Sign in on a mobile client, change the password in a browser, and wait for the client's access token to expire. Its refresh fails.
- Request two reset links. Use one. The other is rejected.
- Create an API token, then change the password. The confirmation lists the token and offers to revoke it.
- Change the password and check that the notice went to the address on file before the change.
