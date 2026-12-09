---
title: In-product AI agent
summary: An assistant built into an existing application that answers questions from the application's own data and carries out tasks through its features, for the person using it and with their permissions. The feature usually called a copilot or an assistant.
status: draft
tags: [ai, agents, llm, automation]
sources:
  - title: "Anthropic: Building effective agents"
    url: https://www.anthropic.com/engineering/building-effective-agents
    note: When a fixed sequence of model calls is enough, and when a model should choose its own steps.
  - title: OWASP Top 10 for LLM Applications 2025
    url: https://genai.owasp.org/llm-top-10/
    note: The security risks specific to applications built on language models.
uses:
  - ref: components/agent-tools
    need: required
    note: The product's own operations, exposed one by one as tools, are the agent's only way to read or change anything. Start with read tools and two or three of the most common changes.
  - ref: components/model-gateway
    need: required
    note: The agent is the most expensive and most frequent caller. Its model, prompt and tool descriptions are versioned together, so every run can be traced to exactly what produced it.
  - ref: components/authentication
    need: required
    note: The agent acts as the signed-in person, never under an identity of its own. A run that continues after the browser closes still belongs to that person, and stops when they lose access or their account is deactivated.
  - ref: components/access-control
    need: required
    note: Every tool call and every retrieval is checked against what the person may do at the moment it happens. The agent can never see or do more than the person could in the interface.
  - ref: components/context-retrieval
    need: recommended
    note: Questions about the product's data are answered from records found when the question is asked, filtered by the asker's permissions. A first release can rely on search tools the agent calls itself.
  - ref: components/realtime-delivery
    need: recommended
    note: Text, tool steps and requests for confirmation reach the screen as events on the conversation's stream. A person who reloads, or opens the conversation on another device, picks up a run in progress.
  - ref: components/notifications
    need: optional
    when: runs continue after the person closes the panel, or start on a schedule
    note: Tell the person when a run finishes, fails, or is waiting for their approval. A run waiting for approval expires after a set time instead of waiting for ever.
  - ref: components/file-attachments
    need: optional
    when: people can give the agent files to read
    note: An uploaded file is text written by someone else that the model will read, with the same risks as any other untrusted content. Extract its text in an isolated job with limits on size and pages.
  - ref: patterns/durable-execution
    need: required
    note: A run is a recorded sequence of model calls and tool calls. It survives a closed tab or a deploy, resumes after its last completed step, and never repeats a step that already changed something.
  - ref: patterns/idempotency-keys
    need: required
    note: Each change a tool makes carries a key derived from the run and the tool call, so a retried step, a resumed run or a regenerated answer cannot make it twice.
  - ref: patterns/optimistic-concurrency
    need: required
    note: Seconds or minutes pass between the agent reading a record and changing it, often while the person edits the same record. The agent's writes carry the version it read and change only what it means to change.
  - ref: patterns/event-sequencing
    need: recommended
    note: Everything a run produces, streamed text and tool steps included, is numbered within the conversation, so a client that reconnects asks for exactly what it missed.
---

## What you are building

A panel or command bar inside your product where a person asks for something in their own words, such as "which of my open deals has nobody touched in two weeks?", "draft a reply to this customer" or "move every bug labelled flaky to the QA project", and a language model does it, using the product's data and features.

The model decides which steps to take. It reads records through tools, may ask a follow-up question, proposes changes, and with the person's approval makes them. It has no door of its own into the database: everything it does goes through the same operations, permission checks and history as a person clicking buttons.

The hard part is not calling a model. It is that you are adding a new kind of actor to your product: one that follows instructions written in plain language, cannot reliably tell its user's instructions from text it reads along the way, is confidently wrong some of the time, and costs money for every word it reads and writes. Most of the design is about keeping that actor inside the bounds of the person it works for. It sees what they may see, does what they may do, asks before anything hard to undo, and leaves a record that says the agent did it.

## Core capabilities

Baseline, even for the first release:

- **A conversation** that belongs to the person and, usually, to where they are in the product: the record or page that was open when they asked.
- **Answers based on the product's data**, with links to the records they came from.
- **Read tools** that search and fetch the records the person can see.
- **A few change tools** for the most common tasks, each with a confirmation the application renders.
- **Streaming**: text appears as it is written, and each tool call shows as a step, such as "Searching issues for 'login'".
- **Stop**: the person can stop a run at any moment, and nothing more happens after the step in progress.
- **Feedback** on each answer, a rating with an optional comment, stored with the run so it can be reviewed.
- **Limits** per run, per person and per workspace, with a clear message when one is reached.

Usually wanted soon after:

- **Runs that keep going** after the person closes the panel, with a notification when they finish or need approval.
- **More actions**, added one at a time, including bulk changes with a preview of every record affected.
- **Files** the person gives the agent to read, such as a spreadsheet to import or a contract to summarise.
- **Conversation history** that can be searched, renamed and deleted.
- **Administrator settings**: turn the agent on or off per workspace, choose which actions it may take and which need confirmation, and whether conversations are kept.

Only when the product is bigger:

- Scheduled and triggered runs ("every Monday, summarise last week's escalations"), agents that act on events with no person in the conversation, shared conversations, memory across conversations, instructions and tools defined by customers, the same tools offered to customers' own agents over a standard protocol, and a choice of model or processing region per customer.

## Data model

Names are illustrative. The relationships and invariants are what matter.

- **Conversation** belongs to one person and one workspace, with a title, created and updated times, the context it started from (such as a record ID), and a deleted-at time.
- **Message** belongs to a conversation and has a role (the person or the agent), content, a sequence number within the conversation, and the run that produced it.
- **Run** is one turn of work by the agent, started by a message. It has a state (queued, running, waiting for confirmation, completed, failed, cancelled, stopped by a limit), the model, prompt and tool versions used, token counts and cost, and start and end times.
- **Step** belongs to a run, in order, and is either a model call or a tool call. A tool call records the tool, its arguments, an idempotency key, its result or error, how long it took, and whether it changed anything.
- **Confirmation** belongs to a step that changes something: the exact arguments shown to the person, a hash of them, who decided, when, and what they decided.
- **Feedback** belongs to a run: a rating, a comment and who gave it.
- **Usage** totals tokens and cost per workspace, person, feature and day, for limits and billing.

Invariants worth enforcing in the database rather than in application code:

- A step's idempotency key is unique, so the same step cannot make its change twice.
- A confirmed step runs only with arguments whose hash matches its confirmation.
- Sequence numbers within a conversation are unique and only increase.
- A run has at most one step in progress.

Every change the agent makes also appears in the product's ordinary activity history, as made by the person through the agent, with a link to the run.

## Decisions that shape the design

Ask about these instead of guessing. Each one changes what the agent can reach, what it costs, or what customers will accept.

- **Answers only, or actions too?** An agent that only reads and answers is far simpler and safer, and is a reasonable first release. Every action added needs a confirmation design, idempotency and tests. Choose the first few actions by what people already do most often, not by what demonstrates well.
- **An agent, or a fixed workflow?** Many AI features are one model call or a fixed sequence of them: summarise this thread, suggest a title, classify this ticket. They are cheaper, faster and easier to test. Use an agent, a model choosing its own steps, where the steps genuinely cannot be known in advance.
- **Where does the data go?** The model provider receives everything in the prompt: the question, the records retrieved, every tool result. Know the provider's terms on training, retention and processing region before the first customer asks. Some will require a region, zero retention, or their own account with the provider.
- **Which actions need confirmation?** By default, anything that is hard to undo, visible to other people, sent outside the product, that spends money, deletes, or changes who can access what. Administrators may require more. The model never decides for itself whether to ask.
- **Who pays, and how much is allowed?** Usage included in the plan with limits, metered credits, or the customer's own key. Each sets the limits you enforce and the usage you have to show.
- **How far can the agent reach?** Limiting it to the record or project the conversation started from gives more focused answers and limits what an injected instruction can get at. Reach across the whole workspace is more useful and needs every safeguard in this recipe.
- **Are conversations kept, and for how long?** They contain the private records the agent read. Keep them for the person's history, for debugging and for evaluation, or delete them after a period. Either way, deleting a conversation has to reach every copy: logs, evaluation sets, and the provider if it keeps anything.
- **Does the agent remember across conversations?** Memory is useful, and it becomes a store of facts about people that must be visible, editable and deletable, and that an instruction hidden in someone else's content can write to.
- **Can it read text from outside?** Emails, tickets from customers, web pages and uploaded files are each a way for an outsider to give the agent instructions. Combined with private data and a way to send data out, that is how data leaks. See [Instructions hidden in content take over the agent](/edge-cases/instructions-in-content-take-over-agent).

## What to leave out at small scale

For a first release, you can skip these without regret and add them later:

- Semantic search with embeddings. Search tools over your existing keyword search and filters answer most questions. Add embeddings when evaluation shows questions failing because of their wording.
- Background, scheduled and triggered runs. Run while the panel is open, and keep the run record so the run can move to a worker later.
- Memory across conversations, shared conversations and custom instructions.
- Several models, fallbacks between providers and a choice of model per customer. Use one pinned model behind a gateway, so that changing it later is configuration.
- Fine-tuning a model. Better tool descriptions, better retrieval and a better evaluation set improve results more and cost less.

Do not skip, at any scale: tools that run as the person through the ordinary permission checks; confirmation rendered by the application for every consequential action; change tools that cannot run twice; limits on steps and spending; a record of every run and step; and an evaluation set that runs before the model or the prompts change. The first three keep the agent from doing harm. The last three are how you find out when it does.

## Operating it

- **"Why did the assistant do that?" becomes a support question.** Keep each run's steps, tool arguments and results long enough to answer it, behind access controls, and give support staff a view of a run that does not mean reading raw logs.
- **Evaluate before every change.** Keep a set of real tasks, used with permission and with private details removed, together with what a correct run does. Run it before changing the model, the prompts, the tool descriptions or retrieval. Models change behavior in ways no type checker catches.
- **The numbers to watch**: the share of runs that complete, hit a limit or fail; how often confirmations are declined, since a rising rate means the agent proposes the wrong things; negative feedback; time to first visible output; cost per run and per workspace; and errors per tool.
- **Read a sample of conversations every week.** Totals hide the failures that matter: an answer that was confidently wrong, an action nobody asked for. Use the feedback to choose which ones to read.
- **Keep a switch that turns the agent off**, per workspace and everywhere, without a deploy. A provider outage, a spending spike and a discovered injection all call for it.
- **Spending changes without warning.** One customer's script, a looping run or a prompt change that doubled the context can multiply the bill overnight. Alert on spending per hour against what is normal, not only on monthly totals.
- **Look for injection attempts.** Flag runs that read content from outsiders and then proposed actions unrelated to the person's request. A flag is not proof, and each is worth a look.
