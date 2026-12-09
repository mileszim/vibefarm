---
title: A single sign-on login takes over an account with the same email
summary: Linking a sign-in from an identity provider to an existing account by matching its email address lets anyone who can make a provider assert that address sign in as the account's owner. Link by the provider's issuer and subject instead.
status: draft
tags: [single-sign-on, oauth, account-takeover]
sources:
  - title: "OpenID Connect Core 1.0, section 5.7: Claim Stability and Uniqueness"
    url: https://openid.net/specs/openid-connect-core-1_0.html
    note: The issuer and subject together are the only claims a relying party can rely on as a stable identifier for the person.
  - title: "Descope: nOAuth, how Microsoft OAuth misconfiguration can lead to full account takeover"
    url: https://www.descope.com/blog/post/noauth
    note: A 2023 write-up of applications that linked accounts on an unverified email claim.
applies_to:
  - components/authentication
level: must
when: people can sign in through an identity provider, such as Google, Microsoft, Okta, or an organisation's own SAML or OpenID Connect provider
---

## Scenario

The application has password accounts and a "Sign in with Microsoft" button. A sign-in comes back from the provider with an email claim, and the application looks up the account with that address and signs the person in.

In a provider that serves many organisations, the email claim can be whatever an organisation's administrator typed into its own directory. Someone creates their own organisation at the provider, gives a user there the address of a victim, and signs in to your application as the victim. No password, no phishing, no action from the victim. This class of flaw was published in 2023 under the name nOAuth.

The same mistake shows up in other ways:

- A customer configures its own SAML provider for enterprise single sign-on. The application accepts any email address that provider asserts, so one customer's provider can sign in as another customer's users.
- Someone changes their email address at the provider. Their next sign-in creates a second, empty account, or attaches to a different account that already had the new address.
- A departed employee's email address is given to a new hire, who signs in and inherits the old account.

## Expected behavior

- Accounts are linked to a provider identity by the pair of issuer and the provider's stable identifier for the person: the subject in OpenID Connect, a persistent name identifier in SAML. Once linked, the email claim is never used to find the account again.
- A first sign-in through a provider attaches to an existing account only if the person proves they own that account, by signing in with its existing method first, or if the organisation has verified that it owns the address's domain and configured this provider for that domain.
- A provider configured by one organisation can only sign in accounts that belong to that organisation, at domains that organisation has verified.
- The email claim is treated as verified only when the provider says it is verified and is authoritative for that domain. Otherwise it is a display value.
- A change of email address at the provider updates the address on the linked account instead of creating or finding another one.

## Why it matters

It is a complete account takeover that needs nothing from the victim and looks in every log like an ordinary sign-in. Administrators who turn on single sign-on expect it to make accounts safer.

## How to verify

- Create a password account for a@example.com. Sign in through a test provider whose user has the address a@example.com and a subject the application has not seen. The existing account is not reached: the person gets a new account, or is asked to sign in with the password to link.
- Change the email address of an already linked user at the test provider. Their next sign-in reaches the same account, now showing the new address.
- Configure a provider for organisation A, then make it assert a user at organisation B's verified domain. The sign-in is refused.
- Make the provider send an address with its verified flag false. The application does not mark the address as verified.
