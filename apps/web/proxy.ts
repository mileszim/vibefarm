import { NextResponse, type NextRequest } from "next/server";

/**
 * Every page is also available as Markdown: add `.md` to the URL, or ask for
 * `text/markdown`. Both are rewritten to the handler under /md.
 */

const KIND = "(recipes|components|patterns|edge-cases)";
const SLUG = "([a-z0-9-]+)";

type Route = [pattern: RegExp, target: (match: RegExpExecArray) => string];

const bySuffix: Route[] = [
  [new RegExp(`^/${KIND}\\.md$`), (m) => `/md/index/${m[1]}`],
  [new RegExp(`^/${KIND}/${SLUG}\\.md$`), (m) => `/md/doc/${m[1]}/${m[2]}`],
  [new RegExp(`^/${KIND}/${SLUG}/(full|checklist)\\.md$`), (m) => `/md/${m[3]}/${m[1]}/${m[2]}`],
  [/^\/search\.md$/, () => "/md/search"],
  [/^\/contribute\.md$/, () => "/md/contribute"],
];

const byAcceptHeader: Route[] = [
  [/^\/$/, () => "/llms.txt"],
  [new RegExp(`^/${KIND}/?$`), (m) => `/md/index/${m[1]}`],
  [new RegExp(`^/${KIND}/${SLUG}/?$`), (m) => `/md/doc/${m[1]}/${m[2]}`],
  [/^\/search\/?$/, () => "/md/search"],
  [/^\/contribute\/?$/, () => "/md/contribute"],
];

function resolve(routes: Route[], pathname: string): string | null {
  for (const [pattern, target] of routes) {
    const match = pattern.exec(pathname);
    if (match) return target(match);
  }
  return null;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const wantsMarkdown = (request.headers.get("accept") ?? "").includes("text/markdown");
  const target = resolve(bySuffix, pathname) ?? (wantsMarkdown ? resolve(byAcceptHeader, pathname) : null);
  if (!target) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = target;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/|md/|favicon|icon).*)"],
};
