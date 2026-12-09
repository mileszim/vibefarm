import type { Issue } from "./parse.ts";
import { ALLOWED_USES, isId, type Doc } from "./schema.ts";
import { headings, internalLinks } from "./markdown.ts";

const REQUIRED_EDGE_CASE_SECTIONS = ["Scenario", "Expected behavior"];

/**
 * Checks that hold across the whole collection: every reference resolves,
 * references point at an allowed kind, and the dependency graph has no cycles.
 */
export function validateCollection(docs: Doc[]): Issue[] {
  const issues: Issue[] = [];
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const referenced = new Set<string>();
  const error = (id: string, message: string) => issues.push({ id, severity: "error", message });
  const warning = (id: string, message: string) => issues.push({ id, severity: "warning", message });

  for (const doc of docs) {
    const seen = new Set<string>();
    for (const use of doc.uses) {
      referenced.add(use.ref);
      const target = byId.get(use.ref);
      if (use.ref === doc.id) error(doc.id, "uses: a document cannot use itself");
      else if (!target) error(doc.id, `uses: "${use.ref}" does not exist`);
      else if (!ALLOWED_USES[doc.kind].includes(target.kind))
        error(doc.id, `uses: ${doc.kind} cannot depend on ${target.kind} ("${use.ref}")`);
      if (seen.has(use.ref)) error(doc.id, `uses: "${use.ref}" is listed more than once`);
      seen.add(use.ref);
      if (use.need === "optional" && !use.when)
        error(doc.id, `uses: "${use.ref}" is optional, so it needs a "when" saying when it applies`);
    }

    for (const ref of doc.appliesTo) {
      referenced.add(ref);
      const target = byId.get(ref);
      if (!target) error(doc.id, `applies_to: "${ref}" does not exist`);
      else if (target.kind === "edge-cases") error(doc.id, `applies_to: an edge case cannot apply to another edge case`);
    }
    if (new Set(doc.appliesTo).size !== doc.appliesTo.length) error(doc.id, "applies_to: contains duplicates");

    for (const link of internalLinks(doc.body)) {
      if (!isId(link.id)) continue;
      if (!byId.has(link.id)) error(doc.id, `body links to "/${link.id}", which does not exist`);
    }

    const found = headings(doc.body);
    if (found.some((heading) => heading.depth === 1))
      error(doc.id, "body must not contain a level-1 heading; the title comes from frontmatter");

    if (doc.kind === "edge-cases") {
      for (const section of REQUIRED_EDGE_CASE_SECTIONS) {
        if (!found.some((heading) => heading.depth === 2 && heading.text === section))
          error(doc.id, `edge cases need a "## ${section}" section`);
      }
      if (!found.some((heading) => heading.depth === 2 && heading.text === "How to verify"))
        warning(doc.id, 'no "## How to verify" section; an agent cannot turn this into a test');
    }

    if (doc.status === "proven" && doc.sources.length === 0)
      error(doc.id, 'status "proven" requires at least one entry in sources');
  }

  for (const cycle of findCycles(docs, byId)) error(cycle[0] ?? "", `dependency cycle: ${cycle.join(" -> ")}`);

  for (const doc of docs) {
    if ((doc.kind === "components" || doc.kind === "patterns") && !referenced.has(doc.id))
      warning(doc.id, "nothing references this document yet");
  }

  return issues;
}

function findCycles(docs: Doc[], byId: Map<string, Doc>): string[][] {
  const cycles: string[][] = [];
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];

  const visit = (id: string) => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "visiting") {
      cycles.push([...stack.slice(stack.indexOf(id)), id]);
      return;
    }
    state.set(id, "visiting");
    stack.push(id);
    for (const use of byId.get(id)?.uses ?? []) if (byId.has(use.ref)) visit(use.ref);
    stack.pop();
    state.set(id, "done");
  };

  for (const doc of docs) visit(doc.id);
  return cycles;
}
