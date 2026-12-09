import { getReport, publicReport } from "@vibefarm/db";
import { db } from "@/lib/content";
import { json } from "@/lib/reports";

/** The status of one report. The ID is unguessable, so having it is the permission to read it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await getReport(db(), id);
  if (!row) return json(404, { error: "not_found", message: "There is no report with this ID." });
  return json(200, publicReport(row, new URL(request.url).origin));
}
