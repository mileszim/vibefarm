---
title: Event sequencing
summary: Giving every change in a stream a server-assigned, strictly increasing number, so that everyone agrees on the order and anyone can tell exactly what they have missed.
status: draft
tags: [ordering, sync, realtime]
---

## Problem

Several clients and servers need to agree on the order in which things happened, and a client that was away needs to find out what it missed. Timestamps cannot do either job. Clocks on different machines disagree, two events can share a timestamp, and a timestamp tells you nothing about whether there is an event between the two you hold.

## Approach

Each stream, such as a channel, a document or an account, has a counter. The server assigns the next number to each event at the moment it commits the event. That number is the order.

- **Assigned by the server, inside the transaction that stores the event.** Lock the stream's counter row, increment it, write the event with the new number, commit. A unique constraint on stream and sequence catches mistakes.
- **Scoped to a stream, not global.** A global counter makes every write in the system wait on one row.
- **Gaps mean something is missing.** A client holding events 41 and 43 knows to wait briefly for 42 and then fetch it.
- **A position is a single number.** "Everything after 1,280 in this stream" is the whole catch-up protocol, and the same number serves as the pagination cursor and the read marker.
- **Edits and deletions are events too**, with their own sequence numbers, if clients need to learn about them during catch-up. Otherwise a client that was offline never hears that a message it holds was deleted.
- **Timestamps remain, for display only.**

## Trade-offs

- Locking a counter row serialises writes within one stream. That is fine for a chat channel or a document. It becomes a bottleneck at thousands of writes per second to a single stream.
- A database sequence or auto-increment column is not a substitute when gaps must mean "missing". Those can skip numbers on rollback, and transactions can commit out of order, so a reader may see 43 before 42 exists and move past it for good.
- Client-side optimistic items do not have a sequence number yet. Show them at the end, and move them into place when the server responds.

## Alternatives

- **Time-ordered unique IDs** such as UUIDv7 or ULID give a rough order without coordination. Good for sorting and for cursors. They cannot detect gaps and are only as ordered as the clocks that made them.
- **Vector clocks and CRDTs** are for when there is no central server to assign order, such as peer-to-peer or offline-first editing. Far more complex; do not reach for them when a server is always in the loop.
