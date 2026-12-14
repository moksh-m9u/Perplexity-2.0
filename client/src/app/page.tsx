import Link from "next/link";
import Header from "@/components/Header";

const GITHUB_URL = "https://github.com/moksh-m9u/Sift";

const steps = [
  {
    n: "01",
    title: "Search",
    body: "Sift breaks your question into queries and searches the web, then searches again if the first pass falls short.",
  },
  {
    n: "02",
    title: "Read",
    body: "It reads the results, weighs them against each other, and keeps track of which source said what.",
  },
  {
    n: "03",
    title: "Write",
    body: "You get a clear answer with citations you can click, so every claim can be checked.",
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0a0a0a] text-gray-900 dark:text-gray-100">
      <Header />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 -top-24 h-96 bg-gradient-to-b from-[#5E507F]/15 to-transparent dark:from-[#5E507F]/25" />
          <div className="relative mx-auto max-w-3xl px-6 pt-20 pb-16 sm:pt-28 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#4A3F71]/20 dark:border-white/10 px-3 py-1 text-xs font-medium text-[#4A3F71] dark:text-teal-400">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
              Web-search chat agent with memory
            </span>
            <h1 className="mt-6 text-4xl sm:text-6xl font-bold tracking-tight">
              Answers you can{" "}
              <span className="text-[#4A3F71] dark:text-teal-400">check</span>.
            </h1>
            <p className="mt-6 text-lg text-gray-600 dark:text-gray-400 leading-relaxed">
              Sift searches the web iteratively, cites its sources, and
              remembers facts about you across conversations using pgvector
              memory on Neon.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/chat"
                className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-[#4A3F71] to-[#5E507F] px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-[#4A3F71]/30 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0a0a0a] transition"
              >
                Try Sift
              </Link>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto rounded-xl border border-gray-300 dark:border-white/15 px-8 py-3.5 text-base font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition"
              >
                View on GitHub
              </a>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="text-center text-2xl sm:text-3xl font-bold tracking-tight">
            How it works
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s) => (
              <div
                key={s.n}
                className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.03] p-6"
              >
                <div className="font-mono text-sm text-[#5E507F] dark:text-teal-400">
                  {s.n}
                </div>
                <h3 className="mt-2 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                  {s.body}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-[#4A3F71]/25 dark:border-teal-400/25 bg-[#4A3F71]/5 dark:bg-teal-400/5 p-6 sm:p-8">
            <div className="font-mono text-sm text-[#5E507F] dark:text-teal-400">
              + Memory
            </div>
            <h3 className="mt-2 text-xl font-semibold">It remembers you</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400 max-w-2xl">
              Facts you share are embedded and stored in Postgres with
              pgvector on Neon. On later questions Sift recalls the relevant
              ones, so answers fit you without repeating yourself.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-3xl px-6 pb-20 text-center">
          <h2 className="text-2xl font-bold tracking-tight">Ask it something.</h2>
          <Link
            href="/chat"
            className="mt-6 inline-block rounded-xl bg-gradient-to-r from-[#4A3F71] to-[#5E507F] px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-[#4A3F71]/30 hover:brightness-110 transition"
          >
            Try Sift
          </Link>
        </section>
      </main>

      <footer className="border-t border-gray-200 dark:border-white/10">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-between gap-2 px-6 py-6 text-sm text-gray-500 dark:text-gray-400">
          <span>Sift. Search, cite, remember.</span>
          <div className="flex gap-5">
            <Link href="/chat" className="hover:text-[#4A3F71] dark:hover:text-teal-400">Chat</Link>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#4A3F71] dark:hover:text-teal-400">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
