import Link from "next/link";
import Header from "@/components/Header";
import AgentLoop from "@/components/AgentLoop";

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
        <section className="mx-auto max-w-5xl px-6 pt-16 pb-14 sm:pt-24">
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent mr-2 align-middle" />
            An agentic research tool
          </p>
          <h1 className="mt-6 font-serif text-5xl sm:text-7xl leading-[1.02] tracking-tight">
            Research that
            <br />
            <em className="text-accent">keeps digging.</em>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted">
            Sift does not stop at one search. It plans a query, reads what comes
            back, notices what is missing and searches again, then writes the
            answer once it has enough evidence.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/chat"
              className="rounded-full bg-ink px-7 py-3 text-sm font-medium text-paper hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              Start researching ↗
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-line px-7 py-3 text-sm hover:border-ink transition-colors"
            >
              Source on GitHub
            </a>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 py-12 border-t border-line">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-3xl sm:text-4xl tracking-tight">The loop</h2>
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted">
              Core architecture
            </span>
          </div>
          <p className="mt-3 max-w-2xl text-muted leading-relaxed">
            One model, one tool, one loop. The interesting part is the decision
            at the bottom: after every observation the agent chooses whether to
            search again or answer.
          </p>
          <div className="mt-8 rounded-2xl border border-line bg-card p-4 sm:p-8">
            <AgentLoop />
          </div>

          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([n, t, b]) => (
              <div key={n} className="bg-paper p-6">
                <div className="font-mono text-[11px] tracking-widest text-accent">{n}</div>
                <h3 className="mt-2 font-serif text-2xl">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 py-12 border-t border-line">
          <h2 className="font-serif text-3xl sm:text-4xl tracking-tight">Under the hood</h2>
          <dl className="mt-8 grid gap-6 sm:grid-cols-2">
            {facts.map(([t, b]) => (
              <div key={t} className="border-l-2 border-accent pl-4">
                <dt className="font-mono text-xs uppercase tracking-widest">{t}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted">{b}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mx-auto max-w-5xl px-6 pt-6 pb-24">
          <div className="rounded-2xl border border-line bg-soft px-8 py-12 text-center">
            <h2 className="font-serif text-3xl sm:text-4xl tracking-tight">
              Ask it something <em className="text-accent">hard.</em>
            </h2>
            <Link
              href="/chat"
              className="mt-6 inline-block rounded-full bg-ink px-7 py-3 text-sm font-medium text-paper hover:opacity-90 transition-opacity"
            >
              Start researching ↗
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-between gap-2 px-6 py-6 font-mono text-[11px] uppercase tracking-widest text-muted">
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
