---
title: Durable execution
summary: Running a long, multi-step task as a recorded sequence of steps, so that it survives crashes, deploys and closed browsers, resumes where it stopped, and never repeats a step that already had an effect.
status: draft
tags: [reliability, background-jobs, agents]
uses:
  - ref: patterns/idempotency-keys
    need: required
    note: Each step that has an effect carries a key fixed before its first attempt, so the step a run resumes at cannot happen twice.
  - ref: patterns/exponential-backoff
    need: recommended
    note: A step that fails for a temporary reason is retried with growing delays before the run is marked as failed.
---

## Problem

Some tasks take many steps and minutes or hours: an AI agent calling a model and then tools, over and over; an import of ten thousand records; a bulk change that notifies people as it goes. Run inside a web request, the task dies with the request. The person closes the tab, the server is redeployed, or a proxy times out, and it stops halfway, after sending the first of two emails, with no record of how far it got.

Starting again from the beginning repeats what was already done. Not starting again leaves it half done.

## Approach

Record the task as it runs, and make the record the thing that is executed.

- **A run is a row** with a state: queued, running, waiting, completed, failed or cancelled. It records who started it and with what input.
- **Every step is recorded.** Before a step that has an effect, write the step with its idempotency key. After it, write its result. Later steps use the recorded result.
- **Resuming replays, it does not redo.** A resumed run walks its recorded steps, uses the stored results of those that completed, and executes only the step that was in progress, with the same idempotency key, so its effect happens once.
- **Steps whose output varies are recorded too.** A model's response, the current time, a random ID: record them, so that a resumed run continues from the same decisions instead of making different ones.
- **Runs execute on workers, not in requests.** A request starts a run and returns its ID. Clients follow its progress through events or by polling.
- **Waiting holds no resources.** A run waiting for a person's approval or for another system is a state in the database, not a sleeping process. The approval, or the other system's answer, resumes it.
- **One worker at a time.** A worker claims a run with a lease that expires. If the worker dies, the lease runs out and another worker resumes the run. A version check on the run's row stops a worker whose lease was taken over from writing to it.
- **Cancellation is a request.** The run checks for it between steps. A step already in progress either finishes, or is abandoned if that is safe.
- **Runs have limits** on steps, total duration, and how long they may wait.

## Trade-offs

- More moving parts: a queue or a polling loop, workers, and tables of runs and steps. For a task that takes a second and changes nothing, an ordinary request is better.
- Recorded steps hold data, including model prompts and tool results. They need a retention period, and must be deleted together with whatever they belong to.
- Code changes while runs are in flight. A run resumed by new code meets steps recorded by old code. Record a version on each run, and either finish old runs with old code or handle both shapes.
- Replaying recorded results means a resumed run does not see changes made in the meantime. Steps that depend on current state read it again.

## Alternatives

- **A job queue with idempotent jobs**, where each step enqueues the next. Simpler, and enough when steps are few and each is safe to repeat on its own.
- **Workflow engines and durable-execution frameworks** provide runs, steps, replay, timers and leases. Use one if your platform already has it, rather than writing your own.
- **Run in the request and accept the loss**, for read-only tasks the person can simply ask for again.
