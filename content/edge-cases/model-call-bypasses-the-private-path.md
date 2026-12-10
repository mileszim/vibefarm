---
title: A model call goes around the private path
summary: A private connection to models protects only the calls that use it. Library defaults, evaluation and monitoring tools, connectors and developers' own assistants send company data to public endpoints. Block every route to model providers except the gateway, and look for traffic that goes around it.
status: draft
tags: [ai-agents, network-security, data-protection]
applies_to:
  - components/model-gateway
  - recipes/agent-platform
level: must
---

## Scenario

A company routes its agents' model calls through a private endpoint to models in its own cloud account, and security approved the platform on that basis. Three months later, a review of outbound traffic finds company data going to public model endpoints from inside the network:

- A team's agent uses an embedding library whose default endpoint is a provider's public API, with a key an engineer created on a personal account while prototyping.
- An evaluation tool scores agents' answers by sending each prompt and answer to its own hosted model.
- An observability service records full prompts and responses in its vendor's cloud.
- A connector in the tool registry summarises long documents by calling a public model itself.
- Developers debugging an agent paste production records into their coding assistants.

Each one works, so nothing fails, and nobody notices.

## Expected behavior

- Agent runtimes and connectors have no direct route to the internet. Outbound traffic is denied by default, with exceptions only for the gateway, the systems behind registered connectors and named services.
- From the networks where agents and connectors run, the public hostnames of model providers resolve to the private endpoints, or do not resolve.
- Teams never receive model provider keys. The gateway holds the only credentials, and keys created outside it are found and revoked.
- Libraries and tools are configured to use the gateway explicitly. No default endpoint is relied on.
- Every tool that receives prompts or responses, such as evaluation, monitoring and tracing, is reviewed as a place the data goes, and either runs inside the company's systems or receives only metadata.
- Connectors that need a model call it through the gateway, under the run's identity and budget.
- Traffic to known model providers from anywhere else, including through the corporate web proxy, is reported to the platform team.

## Why it matters

The private path is usually the first reason security approves the platform, and it protects only what goes through it. When a call goes around it, nothing breaks: the request succeeds, and the data is outside the company with retention terms nobody reviewed.

## How to verify

- From an agent runtime and from a connector, call a model provider's public endpoint directly. The connection fails.
- Resolve a provider's public hostname from inside the agent network. It resolves to the private endpoint, or not at all.
- List every service that receives prompts or responses. Each runs inside the company's systems or receives no content.
- Search last month's network logs for connections to model providers that did not come from the gateway. Each one has been explained.
