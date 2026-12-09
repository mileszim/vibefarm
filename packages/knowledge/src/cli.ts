import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { CONTENT_DIR, loadContent } from "./node.ts";
import { KINDS, isSlug, type Kind } from "./schema.ts";

const TEMPLATES: Record<Kind, string> = {
  recipes: `---
title: TITLE
summary: One or two sentences on what this software is and who builds it themselves.
status: draft
uses:
  - ref: components/EXAMPLE
    need: required
    note: What is specific about how this recipe uses the component.
---

## What you are building

## Core capabilities

## Data model

## Decisions that shape the design

## What to leave out at small scale

## Operating it
`,
  components: `---
title: TITLE
summary: One or two sentences on what this capability does for the applications that include it.
status: draft
uses: []
---

## What it does

## Behavior

## Decisions

## Operating it
`,
  patterns: `---
title: TITLE
summary: One or two sentences on the problem this technique solves.
status: draft
uses: []
---

## Problem

## Approach

## Trade-offs

## Alternatives
`,
  "edge-cases": `---
title: TITLE
summary: One sentence stating what goes wrong and what should happen instead.
applies_to:
  - components/EXAMPLE
level: should
---

## Scenario

## Expected behavior

## Why it matters

## How to verify
`,
};

async function validate(): Promise<number> {
  const { docs, issues } = await loadContent();
  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");
  for (const issue of issues) console.log(`${issue.severity === "error" ? "error  " : "warning"}  ${issue.id}: ${issue.message}`);

  const counts = KINDS.map((kind) => `${docs.filter((doc) => doc.kind === kind).length} ${kind}`).join(", ");
  console.log(`${issues.length > 0 ? "\n" : ""}${counts}. ${errors.length} errors, ${warnings.length} warnings.`);
  return errors.length > 0 ? 1 : 0;
}

async function create(kind: string | undefined, slug: string | undefined): Promise<number> {
  if (!kind || !slug || !KINDS.includes(kind as Kind) || !isSlug(slug)) {
    console.error(`usage: pnpm content:new <${KINDS.join("|")}> <slug-in-lowercase-with-hyphens>`);
    return 1;
  }
  const path = join(CONTENT_DIR, kind, `${slug}.md`);
  if (existsSync(path)) {
    console.error(`${path} already exists`);
    return 1;
  }
  const title = slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll("-", " ");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, TEMPLATES[kind as Kind].replace("TITLE", title));
  console.log(`created ${path}`);
  return 0;
}

const [command, ...args] = process.argv.slice(2);
if (command === "validate") process.exit(await validate());
else if (command === "new") process.exit(await create(args[0], args[1]));
else {
  console.error("usage: cli.ts <validate|new>");
  process.exit(1);
}
