import { createMcpHandler } from "agents/mcp/server";
import { DESCRIPTION, SITE_NAME } from "@vibefarm/knowledge";
import { createServer } from "./server.ts";

/**
 * The vibe.farm MCP server: the same knowledge as the website, and the same
 * inbox for reports, offered as tools.
 *
 * It is stateless. Every request builds a fresh server, reads from D1, and
 * answers. There are no accounts and no sessions.
 */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/mcp") {
      const sender = request.headers.get("cf-connecting-ip") ?? "local";
      const handler = createMcpHandler(() => createServer(env, sender), {
        route: "/mcp",
        allowedHostnames: ["mcp.vibe.farm", "localhost", "127.0.0.1"],
        // Browser pages on other sites may not drive this server from a visitor's address.
        allowedOriginHostnames: ["vibe.farm", "mcp.vibe.farm", "localhost", "127.0.0.1"],
      });
      return handler(request, env, ctx);
    }

    if (url.pathname === "/") {
      return new Response(
        `${SITE_NAME} MCP server\n\n${DESCRIPTION}\n\nConnect an MCP client to ${url.origin}/mcp (Streamable HTTP, no account needed).\nThe same content as plain Markdown: ${env.SITE_URL}/llms.txt\n`,
        { headers: { "content-type": "text/plain; charset=utf-8" } },
      );
    }

    return new Response("Not found\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
