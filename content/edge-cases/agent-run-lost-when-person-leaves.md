---
title: Closing the window loses or cuts off an agent run
summary: A run that lives inside one browser connection dies when the tab closes, the laptop sleeps or the server is redeployed, sometimes halfway through its changes. Runs must continue on the server, survive restarts, and be visible again from any device.
status: draft
tags: [ai, agents, reliability, realtime]
applies_to:
  - patterns/durable-execution
  - components/realtime-delivery
level: should
---

## Scenario

The person asks the agent to update forty records, watches it start, and closes the laptop to catch a train. The run was a loop inside the request that streamed the answer. The connection drops, the server cancels the request, and the run stops after the seventeenth record. When the person opens the conversation again, it shows the answer up to where the stream stopped, and nothing else. There is no way to tell which records were changed.

Other forms:

- A deploy restarts every server and cuts off every run in progress.
- The person reloads the page during a long answer, and the answer is gone, although the run finished on the server.
- A phone moves from Wi-Fi to mobile data, and the stream never resumes.
- The person opens the conversation on a second device and sees nothing of the run in progress.

## Expected behavior

- Runs execute on the server, independently of any connection. A dropped connection does not stop a run. Only the person stopping it, a limit or a failure does.
- Each piece of output and each step is stored as the run produces it, with a sequence number in the conversation.
- A client that connects or reconnects receives what it missed since its last sequence number, then follows the run live. Every device the person opens shows the same state.
- A run interrupted by a deploy or a crash resumes from its last completed step on another server.
- When a run fails part way, the conversation shows which steps completed and which did not.

## Why it matters

Agent runs last long enough for people to walk away from them, which is much of their point. A run that dies with the connection leaves changes half made and no record of them, which is worse than not running at all.

## How to verify

- Start a long run and close the browser. Open the conversation later. The run completed, and the conversation shows all of its output.
- Reload the page in the middle of an answer. The answer continues from where it was.
- Restart the server executing a run. Another server resumes it, and no step is repeated.
- Open the conversation on a second device during a run. Both show the same progress.
