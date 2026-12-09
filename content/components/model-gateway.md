---
title: Model gateway
summary: One place in the application through which every call to a language model passes, so that model versions, timeouts, retries, spending limits, logging and the provider's data terms are handled once instead of in each feature.
status: draft
tags: [ai, llm, cost, reliability]
sources:
  - title: "OWASP Top 10 for LLM Applications 2025: LLM10 Unbounded Consumption"
    url: https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
    note: Runaway cost, denial of service through expensive requests, and using a product as a free model.
uses:
  - ref: patterns/exponential-backoff
    need: required
    note: Providers rate-limit, and become overloaded at busy times. Retry rate-limit, overload and server errors with jitter, honour the provider's Retry-After, and retry in one layer only, since provider client libraries often retry by default.
---

## What it does

Sits between the features that use a language model and the providers that run the models. A feature asks for a purpose, such as "assistant" or "suggest a title". The gateway chooses the model, the parameters and the prompt version, makes the call, enforces limits, records usage, and returns the result or a clear failure.

It can be a module in your application or a separate service. What matters is that there is exactly one path to the provider.

## Behavior

- **Purposes, not models.** Each feature names its purpose. Configuration maps the purpose to a provider, an exact model version, parameters and a prompt version. Changing the model for one feature is then a change of configuration, which can be tested before release and reverted after.
- **Exact model versions.** Pin a dated or numbered model version, never an alias that the provider moves to newer models. See [A model update changes the agent's behavior without a deploy](/edge-cases/model-update-changes-behavior).
- **Long responses stream.** An agent turn on a hard task can take minutes. Stream the response, with one timeout for the first output and another for the whole response, instead of waiting for all of it in one request.
- **How a response ended is checked.** A response can end because it is complete, because it reached the output limit, because the model wants a tool called, or because the provider's safety system declined. Only the first is a finished answer. A response that was cut off or declined is handled as such, and never shown as if it were complete.
- **Limits are checked before the call**: steps and tokens per run, requests and spending per person and per workspace per day, and an overall ceiling. Estimate the size of a request before sending it, and record the actual usage the response reports. See [An agent run loops or spends without limit](/edge-cases/agent-run-spends-without-limit).
- **Usage is metered**: input, output and cached tokens, and cost, per workspace, person, purpose and model. Limits, billing and "why is the bill higher this month?" all depend on it.
- **Requests are built to be cached.** Most providers charge less and answer sooner when a prompt starts with the same text as a recent one. Put what is stable first, such as instructions and tool definitions in a fixed order, and what varies last. A timestamp or request ID near the start of the prompt, or a tool list that changes between turns, defeats caching on every call.
- **Prompts and responses are private data.** They contain what the person asked and every record the agent read. Log metadata for every call. Keep full transcripts only where they are needed, restrict who can read them, and delete them when their conversation is deleted.
- **Failures are clear.** When the provider is down or over its limits after retries, the feature says so and the rest of the product keeps working. Fall back to a second model or provider only if it has been evaluated on the same tasks. An untested fallback is a different product.

## Decisions

- **Which provider, and where the data goes.** Read the provider's terms on whether data is used for training, how long it is kept, and where it is processed. Some customers will require a region, zero retention, or their own account with the provider. Zero-retention arrangements can exclude some provider features, so check which before relying on one.
- **A provider's API, a cloud platform's offering of the same models, or open-weight models you run yourself.** Running models yourself keeps data in house, at the cost of hardware and operational skill, and the models you can run may be less capable at agent work. Evaluate on your own tasks.
- **One model or several.** A capable model for the agent, and a smaller, cheaper one for summaries, titles and classification. Every pairing of model and purpose is another thing to evaluate and keep current.
- **Who pays.** Usage included in the plan with limits, metered credits, or the customer's own key. Each changes what the gateway enforces and what it has to show.

## Operating it

- Watch: time to first output and to completion, errors by type, how close you run to the provider's rate limits, spending per hour against a normal baseline, and the share of input served from cache.
- Keep a switch per purpose that turns the feature off without a deploy, for provider outages, spending spikes and security problems.
- Subscribe to the provider's status page and deprecation notices. Models are retired on a published schedule, and a retired model is an outage you can see coming.
- Keep an evaluation set per purpose, and run it before every change of model, prompt or parameters.
