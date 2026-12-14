import Link from "next/link";
import Header from "@/components/Header";
import AgentLoop from "@/components/AgentLoop";
import MagneticLink from "@/components/MagneticLink";
import HeroTrace from "@/components/HeroTrace";

const GITHUB_URL = "https://github.com/moksh-m9u/Sift";

const steps = [
  ["01", "Plan", "The model reads your question and decides whether it already knows enough or needs evidence."],
  ["02", "Act", "It calls a search tool with a query it wrote itself, up to three times per question."],
  ["03", "Observe", "Results come back as context. The model weighs them and decides: search again, or write."],
  ["04", "Answer", "The final answer streams to you token by token, with the searches it ran shown above it."],
];

const facts = [
  ["ReAct loop", "Reason, act, observe, repeat. Built as a LangGraph state machine."],
  ["gpt-oss-120b", "Served by Groq for fast tool calling."],
  ["Tavily search", "Up to 15 results per call, capped at 3 calls per question."],
  ["Streaming", "Server-sent events from FastAPI, so you watch the research happen."],
];

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <Header />

      <main className="flex-1">
        <div className="relative"><div className="bg-grid pointer-events-none absolute inset-0 h-[640px]" aria-hidden="true" /><div className="glow pointer-events-none absolute inset-x-0 top-0 h-[420px]" aria-hidden="true" />
        <section className="relative mx-auto max-w-7xl px-6 pt-14 pb-16 sm:pt-20 grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3.5 py-1.5 text-sm font-medium text-muted shadow-sm">
            <span className="h-2 w-2 rounded-full bg-accent" />
            Agentic research · open source
          </p>
          <h1 className="mt-6 font-display text-6xl sm:text-7xl xl:text-7xl leading-[1.0]">
            Research that
            <br />
            <em className="text-accent">keeps digging.</em>
          </h1>
          <p className="mt-8 max-w-2xl text-xl sm:text-2xl leading-relaxed text-muted">
            Sift does not stop at one search. It plans a query, reads what comes
            back, notices what is missing and searches again, then writes the
            answer once it has enough evidence.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <MagneticLink href="/chat" className="rounded-full bg-accent px-8 py-3.5 text-base font-medium text-accent-ink shadow-[0_8px_24px_-8px_var(--accent)] hover:brightness-110 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper">Try it now ↗</MagneticLink>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-line bg-card px-8 py-3.5 text-base font-medium hover:border-ink transition-colors"
            >
              Source on GitHub
            </a>
          </div>
        </div>
          <HeroTrace />
        </section></div>

        <section className="mx-auto max-w-7xl px-6 py-12 border-t border-line">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-4xl sm:text-5xl tracking-tight">How research gets done</h2>
            <span className="font-mono text-sm uppercase tracking-widest text-muted">
              Architecture
            </span>
          </div>
          <p className="mt-4 max-w-3xl text-lg sm:text-xl text-muted leading-relaxed">
            One model, one tool, one loop. The interesting part is the decision
            after every observation: the agent chooses whether to search again
            or answer.
          </p>
          <div className="mt-8">
            <AgentLoop />
          </div>

          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([n, t, b]) => (
              <div key={n} className="bg-card p-6">
                <div className="font-mono text-sm tracking-widest text-accent">{n}</div>
                <h3 className="mt-2 font-display text-3xl">{t}</h3>
                <p className="mt-3 text-base leading-relaxed text-muted">{b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-12 border-t border-line">
          <h2 className="font-display text-4xl sm:text-5xl tracking-tight">Under the hood</h2>
          <dl className="mt-8 grid gap-6 sm:grid-cols-2">
            {facts.map(([t, b]) => (
              <div key={t} className="border-l-2 border-accent pl-4">
                <dt className="font-mono text-base uppercase tracking-widest">{t}</dt>
                <dd className="mt-2 text-lg leading-relaxed text-muted">{b}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mx-auto max-w-7xl px-6 pt-6 pb-24">
          <div className="rounded-3xl border border-line bg-card px-8 py-16 text-center">
            <h2 className="font-display text-4xl sm:text-5xl tracking-tight">
              Ask it something <em className="text-accent">hard.</em>
            </h2>
            <MagneticLink href="/chat" className="mt-6 inline-block rounded-full bg-accent px-8 py-3.5 text-base font-medium text-accent-ink shadow-[0_8px_24px_-8px_var(--accent)] hover:brightness-110 transition">Try it now ↗</MagneticLink>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2 px-6 py-8 font-mono text-sm uppercase tracking-widest text-muted">
          <span>Sift, an ongoing experiment by Moksh</span>
          <div className="flex gap-5">
            <Link href="/chat" className="hover:text-ink">Research</Link>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
