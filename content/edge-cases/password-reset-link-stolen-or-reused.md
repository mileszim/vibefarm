---
title: A password reset link can be stolen or used twice
summary: Reset and email sign-in links work like a password for as long as they are valid. They must be single-use, short-lived and stored hashed, point at your own domain whatever the request said, and not leak through referrers, logs or link scanners.
status: draft
tags: [passwords, email, account-takeover]
sources:
  - title: "OWASP Cheat Sheet Series: Forgot Password"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
  - title: "PortSwigger Web Security Academy: Password reset poisoning"
    url: https://portswigger.net/web-security/host-header/exploiting/password-reset-poisoning
    note: How a link built from the Host header sends reset tokens to an attacker.
applies_to:
  - components/authentication
level: must
---

## Scenario

The "forgot password" flow works in testing and goes wrong in several separate ways in production:

- The link in the email is built from the request's Host header. Someone requests a reset for a victim with a forged Host header that names their own server. The victim receives a genuine email from you, clicks the link, and the token arrives at the attacker's server.
- Tokens are stored as plain text, so anyone who can read the database, or a backup of it, can reset every account with a pending link.
- A link works for days and works more than once. A forwarded email, an old message in a shared mailbox, or a mailbox someone gets into later can reset the account months afterwards.
- The reset page loads analytics scripts or images from other sites. The browser sends them the page's full URL, token included, as the referrer.
- A company's email security scanner opens every link in incoming mail. If opening the link performs the sign-in or uses up the token, the scanner signs in, or the person finds the link already used.
- Repeated reset requests fill a person's inbox and damage the sending reputation of every email you send.

## Expected behavior

- The domain in the link comes from configuration, never from the request.
- The token has at least 128 bits of randomness and is stored only as a hash. It expires within an hour, or within about fifteen minutes for links that sign someone in directly.
- Opening the link shows a page. The reset or sign-in happens only when the person submits a form on that page. A scanner that fetches the link changes nothing and does not use up the token.
- The page sends `Referrer-Policy: no-referrer` and loads nothing from other sites. Removing the token from the address bar once the page has loaded is a further safeguard.
- Using a link cancels every other outstanding link for the account and ends other sessions. See [Changing a password leaves other sessions signed in](/edge-cases/password-change-leaves-sessions-signed-in).
- Requests are rate-limited per account and per source address, and the response is the same whether or not the account exists.
- Tokens never appear in application, proxy or analytics logs.

## Why it matters

A reset link is as good as the password for as long as it works. Each of these mistakes turns your own legitimate email into the delivery route for an account takeover, and the victim did nothing wrong except click a link from you.

## How to verify

- Send a reset request with a different Host header. The emailed link points at the configured domain.
- Read the stored token in the database. It is a hash, not the value in the link.
- Use a link twice: the second use fails. Use a link after it expires: it fails.
- Fetch a link with a plain GET from a script. The password is unchanged, and the link still works once from a browser.
- Load the reset page with the browser's network inspector open. No request goes to another site, and the referrer policy is set.
- Request three links and use the newest. The other two fail.
