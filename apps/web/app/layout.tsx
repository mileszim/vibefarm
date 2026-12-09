import type { Metadata } from "next";
import Link from "next/link";
import { DESCRIPTION, KINDS, KIND_INFO, SITE_NAME, TAGLINE } from "@vibefarm/knowledge";
import { GITHUB_REPO, PRODUCTION_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(PRODUCTION_URL),
  title: { default: `${SITE_NAME}: ${TAGLINE}`, template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
};

const navLink = "rounded px-1 py-1 text-muted no-underline hover:text-ink hover:underline";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex flex-col">
        <header className="border-b border-line">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 sm:px-6">
            <Link href="/" className="font-serif text-xl font-semibold tracking-tight no-underline">
              vibe<span className="text-leaf">.</span>farm
            </Link>
            <nav aria-label="Main" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.95rem]">
              {KINDS.map((kind) => (
                <Link key={kind} href={`/${kind}`} className={navLink}>
                  {KIND_INFO[kind].plural}
                </Link>
              ))}
              <Link href="/contribute" className={navLink}>
                Contribute
              </Link>
              <Link href="/about" className={navLink}>
                About
              </Link>
            </nav>
            <form action="/search" method="get" role="search" className="ml-auto w-full sm:w-auto">
              <input
                type="search"
                name="q"
                aria-label="Search"
                placeholder="Search"
                className="h-9 w-full rounded-md border border-line bg-surface px-3 text-[0.95rem] placeholder:text-muted focus-visible:outline-2 focus-visible:outline-leaf sm:w-52"
              />
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">{children}</main>

        <footer className="border-t border-line">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted sm:px-6">
            <span>{TAGLINE} Free and open source.</span>
            <a href="/llms.txt" className="hover:text-ink">
              llms.txt
            </a>
            <a href="/index.json" className="hover:text-ink">
              index.json
            </a>
            <Link href="/about" className="hover:text-ink">
              How it works
            </Link>
            {GITHUB_REPO && (
              <a href={GITHUB_REPO} className="hover:text-ink">
                GitHub
              </a>
            )}
          </div>
        </footer>
      </body>
    </html>
  );
}
