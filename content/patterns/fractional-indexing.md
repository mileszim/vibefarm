---
title: Fractional indexing
summary: Storing an order that people arrange by hand, such as a backlog or a board column, as sortable keys that always leave room for a new key between two neighbours, so that moving one item writes one row.
status: draft
tags: [ordering, drag-and-drop, sync]
sources:
  - title: "Figma: Realtime editing of ordered sequences"
    url: https://www.figma.com/blog/realtime-editing-of-ordered-sequences/
    note: How Figma orders layers with fractional positions, including simultaneous moves by several people.
---

## Problem

People arrange things by hand: a backlog in priority order, cards in a board column, items in a checklist. That order has to be stored. If positions are stored as 1, 2, 3 and so on, moving the last item to the top renumbers every item in the list. One drag becomes hundreds of writes, each a possible conflict with anyone else rearranging the same list, and each an update that every watching client has to receive.

## Approach

Give each item a sort key. When an item moves, give it a new key that sorts strictly between the keys of its new neighbours.

- **Keys are strings compared byte by byte**, generated so that there is always room between any two. Between "a" and "b" there is "aV". Between "a" and "aV" there is "aK". A key gets longer only when the space between its neighbours runs out. Use a well-tested library to generate them: a mistake in key generation corrupts order silently.
- **A move writes one row**, the moved item's key. Nothing else changes.
- **The server computes the key.** The client says which two items it dropped the card between. The server reads their current keys and computes one between them. A client's copy of the list may be out of date.
- **Ties are broken by ID.** Two clients dropping items into the same gap at the same moment can produce equal keys. Sort by key and then by ID, so every client shows the same order, and keep both items.
- **Keys belong to one list.** An item moved to another column gets a key computed from that column's neighbours.
- **Compare keys as bytes.** Index the list ID and the key together, and use a binary collation for the key column. A database's default collation may sort upper and lower case differently from the library that generated the keys.

## Trade-offs

- Keys grow when the same gap is split again and again, such as when people keep moving items to the very top. The growth is slow, roughly one character for every handful of moves into the same gap, but it never reverses by itself. Rebalance occasionally: rewrite one list's keys as short, evenly spaced keys in the same order, in the background, delivered to clients as one update.
- Floating-point numbers look like a simpler version of this and are not. After about fifty halvings of the same gap, two items get the same value and their order becomes arbitrary. See [A manually ordered list runs out of room between positions](/edge-cases/manual-order-runs-out-of-room).
- Keys mean nothing to people. Show positions derived from the order, never the key.

## Alternatives

- **Integer positions with renumbering** are fine for short lists edited by one person at a time, such as the questions in a form.
- **Integers with gaps** such as 10, 20, 30 postpone renumbering without removing it, and when it comes it rewrites the whole list at once.
- **A linked list**, where each item points to the one before it, makes a move a few writes and reading the list a walk from item to item. Simultaneous moves can break the chain. Avoid it in a database.
- **Sequence CRDTs** are for lists that many people edit offline and merge later.
