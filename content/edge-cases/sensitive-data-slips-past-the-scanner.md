---
title: Sensitive data gets past the masking scanner
summary: Scanners built for what people type miss what arrives through tool results, files and retrieved documents, and patterns miss names and unusual formats. Scan every path into the model, measure what the scanner misses, and treat masking as one layer, not the boundary.
status: draft
tags: [privacy, data-protection, ai-agents]
applies_to:
  - components/sensitive-data-tokenization
level: should
---

## Scenario

A platform masks national ID numbers and card numbers in what people type, and security approves agents on the understanding that "models never see personal data". Then:

- A claims agent's tool returns the whole claim record as JSON, with the claimant's name, date of birth and medical notes. The scanner only runs on the chat message.
- ID numbers written with spaces, split across two lines of a scanned letter, or in another country's format, do not match the patterns.
- A spreadsheet attached to a ticket is converted to text and sent whole.
- The model receives a customer's name, home address and date of birth. No pattern covers them, and together they identify the person.

## Expected behavior

- Every input to a model passes the scanner: the person's message, tool results, retrieved passages, file contents, the agent's notes and earlier turns.
- Structured tool results are masked field by field, by the data classes the connector declares for its fields, which is more reliable than scanning the text afterwards.
- Patterns cover the formats of every country the company works in, and text is normalised, removing spaces, punctuation and line breaks, before matching.
- Names and addresses in free text are caught by a second detector, or tools return only the fields the task needs.
- How much the scanner catches is measured per data class on a labelled set, and approvals state what it catches rather than that "personal data is removed".

## Why it matters

Approvals often rest on a sentence such as "models never see customer data". If the scanner only watches what people type, that sentence is false for most of the data that actually reaches the model.

## How to verify

- Have a tool return a record containing a test national ID number. It reaches the model masked.
- Send the same number with spaces, with dashes, and split across two lines. Each is masked.
- Attach a file containing a test card number. The extracted text reaches the model masked.
- Read the latest measurement of the scanner for each data class. It exists, and it is recent.
