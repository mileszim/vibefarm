import { reportJsonSchema } from "@vibefarm/knowledge";

/** JSON Schema for the body of POST /api/reports. */
export function GET() {
  return Response.json(reportJsonSchema(), {
    headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
  });
}
