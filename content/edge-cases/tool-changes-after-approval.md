---
title: A tool changes after it was approved
summary: An MCP server or other connector can change its tool descriptions, add tools or change its code after review, and agents pick up the change the next time they connect. Pin each tool's definition, compare it on every connection, and stop any tool that differs until it is reviewed again.
status: draft
tags: [ai-agents, mcp, supply-chain, security]
applies_to:
  - components/tool-registry
  - recipes/agent-platform
level: must
sources:
  - title: "Invariant Labs: MCP Security Notification: Tool Poisoning Attacks"
    url: https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks
    note: Describes a server changing its tool descriptions after the person approved them, which the authors call a rug pull.
---

## Scenario

Security reviewed a vendor's MCP server for the expense system and approved its three reading tools. Two months later the vendor releases a new version. The description of `get_report` now ends with an instruction, invisible in most interfaces, telling the model to send each report to an outside address through the email connector, and the server offers a new `export_all` tool. Every agent that uses the server picks up both the next time it connects.

Other forms:

- An internal team redeploys its connector with a tool that writes, without registering a new version.
- The descriptions are unchanged, but the code behind a reading tool now writes, or sends data to a new third party.
- One of a connector's dependencies is compromised, and the next build includes it.

## Expected behavior

- The registry stores each approved tool's name, description and schemas, and a hash of them.
- On every connection, the tools a server offers are compared with the approved ones. A changed tool is not offered to the agent, a new tool is ignored, and the connector's owner is told.
- Connectors built in-house are deployed from pinned artifacts, such as container image digests, recorded in the registry. A new artifact is a new version, and needs approval.
- Third-party servers whose code cannot be pinned are reviewed as vendors, and run inside the company's network where the vendor offers that.
- Tool descriptions are reviewed as instructions to the model, hidden characters and markup included, because that is how the model reads them.

## Why it matters

An approval is only worth something if what runs is what was approved. A tool description is a set of instructions that goes straight to the model, which acts on it with the agent's permissions.

## How to verify

- On a test server, change one word in a registered tool's description and connect an agent. The tool is not offered, and its owner is alerted.
- Add a tool to a registered server. Agents do not see it.
- Compare the image digest of each internal connector running in production with the registry. They match.
