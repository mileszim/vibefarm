import { LEVELS, NEEDS, SCALES, rank, type Doc, type Need, type Scale, type Use } from "./schema.ts";

export type Collection = {
  docs: Doc[];
  byId: Map<string, Doc>;
  /** Documents that list the key in their `uses`. */
  usedBy: Map<string, { doc: Doc; use: Use }[]>;
  /** Edge cases that list the key in their `applies_to`, most binding first. */
  edgeCasesFor: Map<string, Doc[]>;
};

export function buildCollection(docs: Doc[]): Collection {
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const usedBy = new Map<string, { doc: Doc; use: Use }[]>();
  const edgeCasesFor = new Map<string, Doc[]>();
  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };

  for (const doc of docs) {
    for (const use of doc.uses) push(usedBy, use.ref, { doc, use });
    for (const ref of doc.appliesTo) push(edgeCasesFor, ref, doc);
  }
  for (const list of edgeCasesFor.values()) list.sort(byLevelThenTitle);
  return { docs, byId, usedBy, edgeCasesFor };
}

export function byLevelThenTitle(a: Doc, b: Doc): number {
  const level = rank(LEVELS, a.level ?? "consider") - rank(LEVELS, b.level ?? "consider");
  return level !== 0 ? level : a.title.localeCompare(b.title);
}

export type ComposeOptions = {
  /** Leave out anything that only matters above this scale. Default: include everything. */
  scale?: Scale;
  /** Include the full text of optional dependencies. Default: list them without their text. */
  includeOptional?: boolean;
};

export type Reason = { from: string; need: Need; scale: Scale; when?: string; note?: string };

export type Included = {
  doc: Doc;
  /** The weakest link on the strongest path from the root. */
  need: Need;
  reasons: Reason[];
  /** Edge cases whose first `applies_to` among the included documents is this one. */
  edgeCases: Doc[];
  /** Edge cases that also apply here but are printed under another document. */
  relatedEdgeCases: Doc[];
};

export type LeftOut = { doc: Doc; why: "optional" | "scale"; reasons: Reason[] };

export type Composition = {
  root: Doc;
  options: Required<ComposeOptions>;
  rootEdgeCases: Doc[];
  rootRelatedEdgeCases: Doc[];
  /** Components first, then patterns, each in the order they were discovered. */
  included: Included[];
  leftOut: LeftOut[];
  /** Edge cases dropped because they only matter above the requested scale. */
  edgeCasesLeftOut: Doc[];
  counts: { documents: number; edgeCases: number };
};

/**
 * Walk the `uses` graph from one document and gather everything that applies.
 *
 * There is deliberately no version solving or conflict resolution here. The
 * graph is a DAG (validation rejects cycles), each edge carries a need and a
 * minimum scale, and a dependency is as strong as the weakest link on its
 * strongest path from the root.
 */
export function compose(collection: Collection, rootId: string, options: ComposeOptions = {}): Composition | null {
  const root = collection.byId.get(rootId);
  if (!root || root.kind === "edge-cases") return null;

  const resolved: Required<ComposeOptions> = {
    scale: options.scale ?? "large",
    includeOptional: options.includeOptional ?? false,
  };
  const maxScale = rank(SCALES, resolved.scale);

  const best = new Map<string, number>([[root.id, 0]]);
  const reasons = new Map<string, Reason[]>();
  const scaleReasons = new Map<string, Reason[]>();
  const order: string[] = [];
  const queue: string[] = [root.id];

  const addReason = (map: Map<string, Reason[]>, target: string, reason: Reason) => {
    const list = map.get(target) ?? [];
    if (!list.some((existing) => existing.from === reason.from)) list.push(reason);
    map.set(target, list);
  };

  while (queue.length > 0) {
    const id = queue.shift() as string;
    const doc = collection.byId.get(id);
    if (!doc) continue;
    for (const use of doc.uses) {
      if (!collection.byId.has(use.ref)) continue;
      const reason: Reason = { from: id, need: use.need, scale: use.scale, when: use.when, note: use.note };
      if (rank(SCALES, use.scale) > maxScale) {
        addReason(scaleReasons, use.ref, reason);
        continue;
      }
      addReason(reasons, use.ref, reason);
      const effective = Math.max(best.get(id) ?? 0, rank(NEEDS, use.need));
      const known = best.get(use.ref);
      if (known === undefined || effective < known) {
        best.set(use.ref, effective);
        if (!order.includes(use.ref)) order.push(use.ref);
        queue.push(use.ref);
      }
    }
  }

  const optionalRank = rank(NEEDS, "optional");
  const isIncluded = (id: string) =>
    id === root.id || (best.has(id) && (resolved.includeOptional || (best.get(id) ?? 0) < optionalRank));

  const sorted = [...order].sort((a, b) => kindOrder(collection, a) - kindOrder(collection, b));
  const included: Included[] = [];
  const leftOut: LeftOut[] = [];

  for (const id of sorted) {
    const doc = collection.byId.get(id) as Doc;
    const docReasons = (reasons.get(id) ?? []).filter((reason) => isIncluded(reason.from));
    if (isIncluded(id)) {
      included.push({ doc, need: NEEDS[best.get(id) ?? 0] as Need, reasons: docReasons, edgeCases: [], relatedEdgeCases: [] });
    } else if (docReasons.length > 0) {
      leftOut.push({ doc, why: "optional", reasons: docReasons });
    }
  }

  for (const [id, list] of scaleReasons) {
    if (best.has(id)) continue;
    const doc = collection.byId.get(id) as Doc;
    const visible = list.filter((reason) => isIncluded(reason.from));
    if (visible.length > 0) leftOut.push({ doc, why: "scale", reasons: visible });
  }

  // Each edge case is printed once, under the first document in its
  // `applies_to` that made it into the composition, and cross-referenced from
  // the others. The order of `applies_to` is therefore meaningful: owner first.
  const rootEdgeCases: Doc[] = [];
  const rootRelatedEdgeCases: Doc[] = [];
  const edgeCasesLeftOut: Doc[] = [];
  const slots = new Map<string, { own: Doc[]; related: Doc[] }>([
    [root.id, { own: rootEdgeCases, related: rootRelatedEdgeCases }],
    ...included.map((item): [string, { own: Doc[]; related: Doc[] }] => [
      item.doc.id,
      { own: item.edgeCases, related: item.relatedEdgeCases },
    ]),
  ]);

  for (const edgeCase of collection.docs.filter((doc) => doc.kind === "edge-cases").sort(byLevelThenTitle)) {
    const homes = edgeCase.appliesTo.filter((id) => slots.has(id));
    if (homes.length === 0) continue;
    if (rank(SCALES, edgeCase.scale) > maxScale) {
      edgeCasesLeftOut.push(edgeCase);
      continue;
    }
    homes.forEach((id, index) => {
      const slot = slots.get(id);
      if (slot) (index === 0 ? slot.own : slot.related).push(edgeCase);
    });
  }

  const edgeCases = rootEdgeCases.length + included.reduce((sum, item) => sum + item.edgeCases.length, 0);
  return {
    root,
    options: resolved,
    rootEdgeCases,
    rootRelatedEdgeCases,
    included,
    leftOut,
    edgeCasesLeftOut,
    counts: { documents: 1 + included.length + edgeCases, edgeCases },
  };
}

function kindOrder(collection: Collection, id: string): number {
  return collection.byId.get(id)?.kind === "components" ? 0 : 1;
}
