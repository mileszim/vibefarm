---
title: The model provider keeps data the platform was approved not to send
summary: A private endpoint keeps traffic off the internet, not out of the provider's storage. Abuse monitoring, features that store conversations, logging settings and new models each have their own retention. Record the terms for every model and feature, and turn off what stores data.
status: draft
tags: [ai-agents, data-protection, compliance, vendors]
applies_to:
  - components/model-gateway
  - recipes/agent-platform
level: must
sources:
  - title: "Microsoft: Data, privacy, and security for Foundry Models sold by Azure in Microsoft Foundry"
    url: https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/openai/data-privacy
    note: Which features store data until the customer deletes it, and how abuse monitoring and its exemption work.
  - title: "Amazon Bedrock: Data retention"
    url: https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
    note: Retention modes, including one in which data may be kept for safety and abuse prevention.
  - title: "OpenAI API reference: Create a model response"
    url: https://developers.openai.com/api/reference/resources/responses/methods/create
    note: The store parameter defaults to true, so responses are kept unless the request says otherwise.
---

## Scenario

The platform was approved because model calls travel over a private endpoint to models in the company's own cloud account, and "the provider keeps nothing". In practice:

- The provider keeps prompts and responses that its abuse monitoring flags, for its staff to review, unless the company applied for an exemption and received it. The exemption covers some models and not others, and is not automatically extended to models released later.
- A team uses an API feature that keeps conversation state on the provider's side, so the agent can continue it later, such as stored responses, threads, uploaded files or batch jobs. These are kept until deleted, or for a default period, whichever endpoint they were sent through. One API stores responses unless each request asks it not to.
- The cloud account's logging of model calls is turned on to debug a problem, and writes every prompt and response into a storage bucket that much of engineering can read.
- The provider changes its retention options, and the setting the company relied on is not offered for a new model a team switches to.

## Expected behavior

- The platform keeps a list of every model and provider feature it allows, with the provider's retention for each, the document it comes from, and the date it was checked.
- The gateway refuses provider features that store data unless they are on the list, and sets the request options that turn storage off on every call.
- Exemptions from the provider's abuse monitoring, or the retention setting the company chose, are confirmed in writing for each model. A model without one is not enabled.
- Logging of prompts and responses in the cloud account is off by default. Turning it on is a reviewed change with an end date, and its destination is treated as a store of sensitive data.
- The terms are checked again on a schedule, and whenever a model or feature is added.

## Why it matters

"Zero retention" is usually what lets regulated data reach a model at all. It is a property of each model, each feature and each account setting, not of the network path, and providers change it. An approval based on the wrong one rests on a claim that is false.

## How to verify

- For each model enabled in the gateway, find the record of its retention terms and when they were last checked.
- Send a request for a provider feature that stores data and is not on the list. The gateway refuses it.
- Inspect a request as the gateway sends it. It carries the options that turn off storage on the provider's side.
- Check the cloud account's settings for logging model calls. Logging is off, or writes to a restricted store that expires.
