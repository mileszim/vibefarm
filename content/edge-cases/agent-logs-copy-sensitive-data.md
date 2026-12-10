---
title: Agent logs copy the data the platform was protecting
summary: Sending full prompts, responses and tool results to tracing, monitoring and the SIEM copies everything agents read into systems with wider access and longer retention. Export identifiers, metadata and keyed hashes, and keep content, if at all, in a restricted store.
status: draft
tags: [ai-agents, logging, data-protection, compliance]
applies_to:
  - components/decision-lineage
  - components/audit-log
level: must
---

## Scenario

To meet the requirement to "stream every prompt and tool call to the SIEM", the platform sends each model request and response, and each tool result, to the company's SIEM and to an observability service. Within a month:

- Customers' account numbers, claimants' medical notes and salary data can be searched by everyone with access to the SIEM, a few hundred people across IT, and by the observability vendor's support staff.
- The SIEM keeps everything for seven years. The source systems delete a customer's data when they leave, so deletion requests can no longer be completed.
- Masking runs before the model call but after logging, so the logs hold the real values.
- The SIEM stores a plain SHA-256 hash of each prompt. Prompts that contain only an account number are recovered by hashing every possible account number.

## Expected behavior

- What leaves the platform for logging and security tools is metadata: who, which agent and version, which tools, which systems and record IDs, outcomes, sizes, data classes detected, and timings.
- Where content must be matched, the export carries a keyed hash, with the key held outside the system receiving it.
- Logging happens after masking, so anything kept shows placeholders, not values.
- Full content, where it is kept for investigations, stays in a restricted store inside the company's systems, with access limited and recorded, and retention and deletion that follow the systems the data came from.
- Every destination of logs and traces is reviewed as a place the data goes, the same way as a model provider.

## Why it matters

Logging is the most common way data leaves a well-protected path, because it is added for good reasons by people thinking about debugging rather than privacy. A platform that keeps data inside its network and then copies it into every monitoring tool has moved the leak, not closed it.

## How to verify

- Run an agent on a record that contains a test account number. Search the SIEM, the observability service and the application logs for the number. It is not found.
- Search for the run ID or the record ID instead. The run is found.
- Delete a test customer in the source system and follow the deletion process. Nothing of theirs remains in the run store once its retention has passed.
