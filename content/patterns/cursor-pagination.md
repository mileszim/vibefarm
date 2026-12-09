---
title: Cursor pagination
summary: Paging through a list by asking for the items after a specific item, rather than by page number or offset, so pages stay correct and fast while the list is changing.
status: draft
tags: [apis, pagination, performance]
sources:
  - title: "Use The Index, Luke: We need tool support for keyset pagination"
    url: https://use-the-index-luke.com/no-offset
    note: Why offset-based paging is slow and unstable, with database-level detail.
---

## Problem

Paging with "skip 40, take 20" breaks when the list changes between requests. A new item at the top shifts everything down, so the next page repeats an item. A deleted item shifts everything up, so the next page skips one. It also gets slower with every page, because the database reads and throws away all the skipped rows.

## Approach

Each page request names a position in the list and a direction: "20 items before sequence 1,280". The position is a value from the last item the client already has.

- **Sort by something unique and stable.** A sequence number or a creation-ordered ID. If the sort key can tie, such as a timestamp, add the ID as a second key and include both in the cursor.
- **The query is a range condition on an index**: where the key is less than the cursor, ordered descending, with a limit. Cost does not depend on how deep the page is.
- **Fetch one more than the page size** to know whether there is another page, instead of running a count.
- **Support both directions and an anchor.** "Around this item" loads a page on each side of a target, which is what opening a link to a specific item, or a search hit, needs.
- **Treat the cursor as opaque** in public APIs. Encode it, so clients cannot depend on its contents and you can change them.

## Trade-offs

- No "jump to page 7" and no total page count. For feeds, histories and logs nobody misses them. For a table where people expect page numbers, offsets may be the right call despite their problems.
- The sort order is fixed by the index. Letting people sort by arbitrary columns means a cursor format and an index per sort order.
- If the sort key of an item can change, such as "last updated", items move while the reader pages and can be seen twice or missed. Prefer a key that never changes.

## Alternatives

- **Offset and limit**: fine for small, mostly static lists and for admin tables.
- **Snapshot paging**: record the list of IDs at the first request and page through that. Stable, at the price of server-side state per reader.
