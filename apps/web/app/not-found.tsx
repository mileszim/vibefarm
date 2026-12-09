import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-3xl">
      <h1 className="m-0 font-serif text-4xl font-semibold tracking-tight">Nothing grows here</h1>
      <p className="mt-4 text-lg text-muted">
        There is no page at this address. Try the <Link href="/recipes">recipes</Link>, or <Link href="/search">search</Link>.
      </p>
    </div>
  );
}
