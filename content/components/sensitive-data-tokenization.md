---
title: Sensitive data tokenization
summary: Finding values such as account numbers, national ID numbers and customers' names in text before it reaches a model, replacing them with placeholders, and putting the real values back only inside your own systems, for the run and the person they belong to.
status: draft
tags: [privacy, security, ai-agents, compliance]
uses:
  - ref: components/access-control
    need: required
    note: A placeholder is turned back into its value only for the person the run acts for, and only where that person may see the value.
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: Record detections by data class, where values were restored, and restorations that were refused. Never the values.
---

## What it does

Sits on every path into a model and every path out of the company's systems. On the way in, a scanner finds sensitive values in the text, replaces each with a placeholder such as `[ACCOUNT_7Q2F9X]`, and stores the mapping inside the company's systems. The model reads and writes placeholders. On the way out, where a tool call or an answer needs the real value, the platform puts it back, in places allowed to hold it.

It reduces what a model, a model provider and every log after the model can see. It does not replace the private path to the model or the provider's retention terms, because no scanner finds everything.

## Behavior

- **Every path into the model is scanned**, not only the person's message: tool results, retrieved documents, file contents, earlier turns and the agent's own notes. Tool results usually carry far more sensitive data than what people type. See [Sensitive data gets past the masking scanner](/edge-cases/sensitive-data-slips-past-the-scanner).
- **Structured data is masked by field.** A connector declares the data class of each field it returns, so values are masked by what they are rather than by what they look like.
- **Detection is deterministic where it can be**: patterns with checksums for formats such as card numbers, national ID numbers and IBANs, after removing spaces and punctuation, and lookups of known values, such as the identifiers of the records the run is reading. A trained detector for names and addresses in free text is a second layer.
- **Placeholders are consistent within a run.** The same value gets the same placeholder throughout, so the model can tell that two mentions are the same customer. Different values never share one.
- **Placeholders are scoped and unguessable.** A placeholder resolves only within the run, and for the person, it was made for. It contains a random part, not a counter, and expires with the run. See [A placeholder is turned back into another person's data](/edge-cases/placeholder-restored-for-wrong-person).
- **Values are restored where they are used.** When the model calls a tool with a placeholder, such as "update account [ACCOUNT_7Q2F9X]", the tool executor substitutes the value inside the company's systems. Text sent outside the company, such as an email to a customer, is restored only for data classes allowed to leave.
- **The model gets attributes instead of values when it needs to reason.** If a task depends on a customer's age band, or on whether two dates are more than a month apart, a tool works it out from the real values and returns the answer.
- **Some values are never sent at all**, masked or not, such as passwords, keys and full card numbers. Finding one stops the call, or removes the value outright.

## Decisions

- **Which data classes, and what happens to each**: removed, masked, or allowed for approved agents. Usually decided with the data protection officer, per class and per agent.
- **Realistic or obvious placeholders.** Placeholders shaped like real values, such as a well-formed but fake card number, keep validation in tools working, and can be mistaken for real data in logs and outputs. Obvious placeholders are safer, and need tools that accept them.
- **In the gateway or as a service.** A library in the gateway adds the least delay. A separate service keeps the mapping store in one place, with its own access controls, and can serve several gateways.
- **How long mappings live.** For one run, for a conversation, or longer for agents that pick work up again over days. Longer means a larger store of exactly the data you were protecting.

## Operating it

- Measure the scanner against a labelled set of real examples for each data class: what it finds and what it misses. Measure again when formats, languages or sources change.
- Watch detections by agent and data class. A sudden rise usually means a tool started returning a field it did not return before.
- Treat the mapping store as one of the most sensitive databases you run: encrypted, with every read recorded, and emptied on schedule.
- Scan what the model writes, too. A real value in a model's output that it was never given shows where the scanner missed it on the way in.
