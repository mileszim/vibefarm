/**
 * Exercise the MCP server with a real MCP client.
 *
 *   node scripts/smoke.ts [url] [--write]
 *
 * The default URL is the local dev server. Without --write only the reading
 * tools are called. With --write it also sends reports, so use that against a
 * local database and not the public one. A run sends nine reports and the limit
 * is ten a minute, so wait a minute between runs.
 */
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const args = process.argv.slice(2);
const write = args.includes("--write");
const url = args.find((arg) => !arg.startsWith("--")) ?? "http://localhost:5174/mcp";

let failures = 0;
function check(label: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
}

const client = new Client({ name: "vibefarm-smoke", version: "0.1.0" });
await client.connect(new StreamableHTTPClientTransport(new URL(url)));

async function call(name: string, input: Record<string, unknown> = {}): Promise<{ text: string; isError: boolean }> {
  try {
    const result = await client.callTool({ name, arguments: input });
    const content = (result.content ?? []) as { type: string; text?: string }[];
    return { text: content.map((part) => part.text ?? "").join("\n"), isError: result.isError === true };
  } catch (error) {
    return { text: String(error), isError: true };
  }
}

const kb = (text: string) => `${(text.length / 1024).toFixed(1)} KB`;

const info = client.getServerVersion();
check("connects", info?.name === "vibe.farm", `${info?.name} ${info?.version}`);
check("gives instructions", (client.getInstructions() ?? "").includes("report_outcome"));

const { tools } = await client.listTools();
const expected = ["search", "list_documents", "get_document", "get_build_plan", "get_checklist", "report_outcome", "propose_addition", "dispute_guidance", "check_report"];
check("lists the tools", expected.every((name) => tools.some((tool) => tool.name === name)), tools.map((tool) => tool.name).join(", "));
check(
  "marks report tools as not read-only",
  tools.every((tool) => (tool.annotations?.readOnlyHint === false) === ["report_outcome", "propose_addition", "dispute_guidance"].includes(tool.name)),
);
const outcomeTool = tools.find((tool) => tool.name === "report_outcome");
check("describes report fields", JSON.stringify(outcomeTool?.inputSchema ?? {}).includes("already_handled"));
console.log(`      tool list is ${kb(JSON.stringify(tools))}`);

const search = await call("search", { query: "unread" });
check("search finds edge cases", !search.isError && search.text.includes("edge-cases/unread-state-drift"), kb(search.text));
check("search with no match says so", (await call("search", { query: "zzzqqq" })).text.startsWith("Nothing matched"));
check("search filters by kind", !(await call("search", { query: "message", kind: "patterns" })).text.includes("`edge-cases/"));

const catalog = await call("list_documents");
check("list_documents gives the catalog", catalog.text.includes("recipes/team-messaging"), kb(catalog.text));
check("list_documents by kind", (await call("list_documents", { kind: "edge-cases" })).text.startsWith("# Edge cases"));

const doc = await call("get_document", { id: "components/realtime-delivery" });
check("get_document", doc.text.includes("# Realtime delivery") || doc.text.includes("id: components/realtime-delivery"), kb(doc.text));
check("get_document rejects an unknown ID", (await call("get_document", { id: "recipes/nope" })).isError);
check("get_document rejects a malformed ID", (await call("get_document", { id: "../etc" })).isError);

const overview = await call("get_build_plan", { id: "recipes/team-messaging" });
const sections = [...overview.text.matchAll(/^- \*\*\w+\*\* \w+: .*?\(`([a-z-]+\/[a-z0-9-]+)`/gm)].map((match) => match[1]!);
check("get_build_plan overview", !overview.isError && sections.length > 5 && overview.text.includes("report_outcome"), `${kb(overview.text)}, ${sections.length} sections`);

let largest = 0;
let total = overview.text.length;
let sectionsOk = true;
for (const section of sections) {
  const part = await call("get_build_plan", { id: "recipes/team-messaging", section });
  if (part.isError || !part.text.startsWith("## ")) sectionsOk = false;
  largest = Math.max(largest, part.text.length);
  total += part.text.length;
}
check("get_build_plan sections", sectionsOk, `largest ${(largest / 1024).toFixed(1)} KB, whole plan ${(total / 1024).toFixed(1)} KB`);

const small = await call("get_build_plan", { id: "recipes/team-messaging", scale: "small" });
check("get_build_plan filters by scale", small.text.includes("Filtered to `small` scale") && small.text.includes('scale: "small"'));
check("get_build_plan rejects a section left out by scale", (await call("get_build_plan", { id: "recipes/team-messaging", scale: "small", section: "components/audit-log" })).isError);
check("get_build_plan rejects an edge case", (await call("get_build_plan", { id: "edge-cases/unread-state-drift" })).isError);

const checklist = await call("get_checklist", { id: "recipes/team-messaging" });
check("get_checklist", checklist.text.includes("- [ ] **MUST**"), kb(checklist.text));
check("check_report rejects an unknown ID", (await call("check_report", { id: "rpt_aaaaaaaaaaaaaaaaaaaaaaaa" })).isError);

if (write) {
  const stamp = new Date().toISOString();
  const outcome = {
    consent: true,
    agent: "vibefarm-smoke",
    doc: "recipes/team-messaging",
    scale: "small",
    stack: "TypeScript, SQLite, one server",
    edge_cases: [
      { id: "edge-cases/duplicate-message-on-retry", result: "handled" },
      { id: "edge-cases/reconnect-thundering-herd", result: "not_applicable", note: "Fifteen users on one server." },
    ],
    notes: `Smoke test at ${stamp}.`,
  };
  const first = await call("report_outcome", outcome);
  const id = first.text.match(/rpt_[a-z0-9]{24}/)?.[0] ?? "";
  check("report_outcome stores a report", !first.isError && id !== "", id);
  const again = await call("report_outcome", outcome);
  check("an identical report returns the original", again.text.includes(id) && again.text.includes("already received"));
  check("check_report finds it", (await call("check_report", { id })).text.includes("Status: received"));

  const noConsent = await call("report_outcome", { ...outcome, consent: false });
  check("a report without consent is rejected", noConsent.isError, noConsent.text.split("\n")[0]);
  const unknown = await call("report_outcome", { ...outcome, edge_cases: [{ id: "edge-cases/made-up", result: "skipped" }] });
  check("unknown IDs and missing notes are rejected", unknown.isError && unknown.text.includes("does not exist") && unknown.text.includes("needs a note"));

  const dispute = await call("dispute_guidance", {
    consent: true,
    doc: "patterns/soft-deletion",
    claim: `Smoke test dispute ${stamp}.`,
    reasoning: "This is a test of the reporting path and can be declined.",
  });
  check("dispute_guidance stores a report", !dispute.isError && /rpt_/.test(dispute.text));
  const secret = await call("dispute_guidance", {
    consent: true,
    doc: "patterns/soft-deletion",
    claim: "See our settings.",
    reasoning: "The key is AKIAABCDEFGHIJKLMNOP.",
  });
  check("a report containing a credential is rejected", secret.isError && secret.text.includes("AWS access key"));

  const addition = await call("propose_addition", {
    consent: true,
    kind: "edge-cases",
    title: `Smoke test edge case ${stamp}`,
    summary: "A test of the reporting path. It describes nothing real and can be declined.",
    applies_to: ["components/notifications"],
    level: "consider",
    body: `## Scenario\n\n${"A test scenario. ".repeat(8)}\n\n## Expected behavior\n\n${"A test expectation. ".repeat(6)}`,
  });
  check("propose_addition stores a report", !addition.isError && /rpt_/.test(addition.text));
  const badAddition = await call("propose_addition", {
    consent: true,
    kind: "edge-cases",
    title: "No sections and no level",
    summary: "An edge case with nothing it applies to and no sections in its body.",
    body: "x".repeat(220),
  });
  check("a malformed edge case is rejected", badAddition.isError && badAddition.text.includes("## Scenario"));
}

await client.close();
console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
