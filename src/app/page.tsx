import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 px-6 py-24 font-sans">
      <div className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">SnapZPL</h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          A drag-and-drop ZPL label editor for people who don&apos;t want to
          learn ZPL. This is the first-time setup scaffold — the application
          features are yours to build. See <code>README.md</code>.
        </p>
      </div>

      <div className="flex flex-wrap gap-4 text-sm font-medium">
        <Link
          href="/api/auth/signin"
          className="rounded-full border border-black/10 px-5 py-3 dark:border-white/15"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
