---
title: A local MCP server can be driven by any web page the person visits
summary: A local server listening over HTTP can be reached by web pages in the person's browser, through cross-site requests or DNS rebinding, and from the network if it listens on every interface. It must check Origin and Host, listen only on loopback and require a token, or use stdio.
status: draft
tags: [ai, localhost, dns-rebinding]
sources:
  - title: "Model Context Protocol, Streamable HTTP transport: Security & Endpoint"
    url: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
    note: Servers must validate the Origin header, and local servers should bind only to localhost.
applies_to:
  - recipes/mcp-server
level: must
when: the server runs on the person's own machine and listens for HTTP rather than using stdio
---

## Scenario

A developer tool ships a local MCP server at `http://0.0.0.0:3000/mcp`, with no authentication and tools that read files and run commands. It assumes nothing but the person's own assistant will ever talk to it.

- **From any web page.** A page the developer opens sends requests to `http://localhost:3000/mcp` from their browser. The browser stops the page from reading the response, but it does not stop the request, and a request is enough to run a command.
- **DNS rebinding.** A page on `attacker.example` changes its DNS record to point at `127.0.0.1` after it has loaded. Its later requests go to the local server, and the browser treats them as same-origin, so the page can read the responses too.
- **From the network.** Listening on `0.0.0.0` makes the server reachable from every other machine on the same café or office network.

## Expected behavior

- Local servers use stdio where the client supports it. That removes the network from the picture.
- A local HTTP server listens on `127.0.0.1` (and `[::1]`) only, never on every interface.
- Every request's `Origin` header is checked. Requests from origins that are not explicitly allowed get 403.
- Every request's `Host` header must be a loopback name or address, such as `localhost` or `127.0.0.1`, with the expected port. That is what defeats DNS rebinding, because the rebound request still says `attacker.example`.
- The server generates a random token when it starts, hands it to the client through its configuration, and refuses requests without it.
- Requests must have `Content-Type: application/json`, which a page cannot send to another origin without the browser first asking that origin's permission. The server never sends permissive CORS headers such as `Access-Control-Allow-Origin: *`.

## Why it matters

A local server has the person's own access to their files, credentials and shell. Without these checks, any web page they open, or anyone sharing their network, can use it, and nothing visible happens on screen.

## How to verify

- Send a request with `Origin: https://example.com`. It gets 403.
- Send a request with `Host: attacker.example`. It is refused.
- From another machine on the same network, connect to the server's port. The connection is refused.
- Send a request without the startup token. It gets 401.
- Send a request with `Content-Type: text/plain`. It is refused.
