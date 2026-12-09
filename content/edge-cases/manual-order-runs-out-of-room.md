---
title: A manually ordered list runs out of room between positions
summary: Storing a hand-arranged order as floating-point or integer positions breaks after enough moves. Either items end up with equal positions and swap places between page loads, or one drag rewrites the whole list.
status: draft
tags: [ordering, drag-and-drop]
applies_to:
  - patterns/fractional-indexing
level: should
---

## Scenario

A team keeps its release blocker at the top of the backlog and, every morning, drags the next most urgent item to just below it. Positions are floating-point numbers, and a moved item takes the midpoint of its new neighbours, so the gap under the top item halves with every move. After about fifty moves the midpoint equals one of the neighbours: floating point has run out of digits. Two items now have the same position, and the database returns them in whatever order it likes. The backlog shows them one way, the board the other, and they swap places on reload. Nobody can make the order stick.

The integer version fails differently. Positions are 1 to n, and every move renumbers the list. Dragging an item to the top of a 2,000-item backlog writes 2,000 rows and sends 2,000 updates to every open client. Anyone else moving an item in that list at the same moment gets an error, or has their move silently undone.

## Expected behavior

- Moving an item writes only that item's position.
- Any number of moves into the same gap keeps working.
- Two items get equal positions only when they were dropped into the same gap at the same moment, and then a stable tiebreaker such as the item ID decides their order, identically for every client.
- Every view of the same list, including the backlog, the board column and the API, uses the same ordering: position, then ID.
- When keys grow long, rebalancing runs in the background and preserves the order exactly.

## Why it matters

Ordering bugs feel like the software ignoring people. They appear only after months of use, by which time fixing them means migrating every stored position.

## How to verify

- Repeatedly drag the bottom item of a list to just below the top item, 1,000 times. Every move takes effect, the order shown matches the moves made, and no two items share a position.
- Move one item in a 2,000-item list and count the rows written to the ordering table. One.
- From two clients, drop different items into the same gap at the same moment. Both appear, in the same order on both clients, and stay in that order after reloading.
