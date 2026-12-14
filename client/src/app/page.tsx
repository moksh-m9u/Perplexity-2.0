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
  ["Loop", "ReAct", "Reason, act, observe, repeat. A two-node LangGraph state machine."],
  ["Model", "gpt-oss-120b", "Open-weight model on Groq with tool calling, reasoning effort set to low."],
  ["Search", "Tavily", "Up to 15 results per call, at most 3 calls per question."],
  ["Streaming", "SSE", "FastAPI sends server-sent events, so each step shows as it happens."],
  ["Memory", "pgvector", "Facts recalled by vector search on Neon Postgres, plus session entity state."],
];

// Verified against arXiv. "use" says honestly how (or whether) Sift uses each one.
const papers: { year: string; authors: string; title: string; id: string; tag: string; use: string }[] = [
  {
    year: "2022", authors: "Yao et al.", id: "2210.03629", tag: "Implements",
    title: "ReAct: Synergizing Reasoning and Acting in Language Models",
    use: "The core of Sift: the model interleaves reasoning with tool calls and reads each result before deciding what to do next.",
  },
  {
    year: "2023", authors: "Schick et al.", id: "2302.04761", tag: "Informs",
    title: "Toolformer: Language Models Can Teach Themselves to Use Tools",
    use: "Background for letting a language model decide when to call a search tool and what to ask it.",
  },
  {
    year: "2020", authors: "Lewis et al.", id: "2005.11401", tag: "Informs",
    title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks",
    use: "The idea behind grounding answers in retrieved text, used here for both web results and pgvector memory.",
  },
  {
    year: "2023", authors: "Asai et al.", id: "2310.11511", tag: "Related",
    title: "Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection",
    use: "Retrieval on demand rather than every time. Sift gets a similar effect by letting the model choose whether to search.",
  },
  {
    year: "2023", authors: "Shinn et al.", id: "2303.11366", tag: "Not used",
    title: "Reflexion: Language Agents with Verbal Reinforcement Learning",
    use: "Agents that critique their own attempts and retry. Sift does not do this: it has no self-critique step, only the search loop.",
  },
  {
    year: "2025", authors: "OpenAI", id: "2508.10925", tag: "Model",
    title: "gpt-oss-120b & gpt-oss-20b Model Card",
    use: "The model that runs the loop, including its tool use and reasoning-effort settings.",
  },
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
            <h2 id="architecture" className="scroll-mt-24 font-display text-4xl sm:text-5xl tracking-tight">How research gets done</h2>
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

        <section id="stack" className="scroll-mt-24 mx-auto max-w-7xl px-6 py-12 border-t border-line">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-4xl sm:text-5xl tracking-tight">Under the hood</h2>
            <span className="font-mono text-sm uppercase tracking-widest text-muted">Stack</span>
          </div>
          <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {facts.map(([label, name, body]) => (
              <div key={name} className="rounded-2xl border border-line bg-card p-5 shadow-sm">
                <dt className="font-mono text-xs uppercase tracking-widest text-accent">{label}</dt>
                <dd className="mt-3 font-display text-2xl leading-tight text-ink">{name}</dd>
                <dd className="mt-2 text-[15px] leading-relaxed text-muted">{body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="research" className="scroll-mt-24 mx-auto max-w-7xl px-6 py-12 border-t border-line">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-4xl sm:text-5xl tracking-tight">The research behind it</h2>
            <span className="font-mono text-sm uppercase tracking-widest text-muted">Papers</span>
          </div>
          <p className="mt-4 max-w-3xl text-lg text-muted leading-relaxed">
            Sift is built on ReAct. The others are related work, and the tag on each one says how much of it is actually in the code.
          </p>
          {(() => {
            const [react, ...rest] = papers;
            const Link2 = ({ id }: { id: string }) => (
              <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-mono text-xs uppercase tracking-widest text-muted transition-colors group-hover:text-accent">
                arXiv:{id} <span aria-hidden="true">↗</span>
              </span>
            );
            return (
              <div className="mt-8 grid gap-4 lg:grid-cols-6">
                <a
                  href={`https://arxiv.org/abs/${react.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group grid gap-8 rounded-2xl border border-accent/60 bg-card p-6 shadow-sm transition hover:shadow-md sm:p-8 lg:col-span-6 lg:grid-cols-[1.1fr_1fr]"
                >
                  <div className="flex flex-col">
                    <div className="flex items-center gap-3">
                      <span className="rounded-full border border-accent bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">{react.tag}</span>
                      <span className="font-mono text-sm text-muted">{react.year} · {react.authors}</span>
                    </div>
                    <h3 className="mt-4 font-display text-3xl leading-tight text-ink group-hover:text-accent sm:text-4xl">{react.title}</h3>
                    <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-muted">{react.use}</p>
                    <Link2 id={react.id} />
                  </div>
                  <div className="rounded-xl border border-line bg-paper p-4 font-mono text-[13px] leading-relaxed" aria-label="Illustrative ReAct trace">
                    {[
                      ["Thought", "I need current figures, so I should search."],
                      ["Act", "search(\"pgvector vs dedicated vector db\")"],
                      ["Observe", "15 results. Nothing on write throughput."],
                      ["Thought", "Not enough. Search once more."],
                      ["Act", "search(\"pgvector write throughput\")"],
                      ["Answer", "Enough evidence. Write it up."],
                    ].map(([k, v], i) => (
                      <div key={i} className="flex gap-3 border-b border-line py-2 last:border-0">
                        <span className={`w-16 shrink-0 uppercase tracking-wider ${k === "Act" ? "text-accent" : k === "Answer" ? "text-ink" : "text-muted"}`}>{k}</span>
                        <span className="text-ink">{v}</span>
                      </div>
                    ))}
                    <div className="pt-2 text-[11px] uppercase tracking-widest text-muted">Illustrative</div>
                  </div>
                </a>

                {rest.map((p, i) => (
                  <a
                    key={p.id}
                    href={`https://arxiv.org/abs/${p.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group flex flex-col rounded-2xl border border-line bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-ink hover:shadow-md ${i < 3 ? "lg:col-span-2" : "lg:col-span-3"}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted">{p.tag}</span>
                      <span className="font-mono text-sm text-muted">{p.year}</span>
                    </div>
                    <h3 className="mt-4 font-display text-xl leading-snug text-ink group-hover:text-accent">{p.title}</h3>
                    <div className="mt-1 text-sm text-muted">{p.authors}</div>
                    <p className="mt-3 text-[15px] leading-relaxed text-muted">{p.use}</p>
                    <Link2 id={p.id} />
                  </a>
                ))}
              </div>
            );
          })()}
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

      <footer className="border-t border-line bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Link href="/" className="font-serif text-3xl tracking-tight text-ink">
              Sift<span className="text-accent">.</span>
            </Link>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted">
              An open-source agentic research tool. It plans searches, reads what comes back, and searches again until it can answer.
            </p>
          </div>
          <nav aria-label="Product" className="text-[15px]">
            <div className="font-mono text-xs uppercase tracking-widest text-muted">Product</div>
            <ul className="mt-4 space-y-3">
              <li><Link href="/chat" className="text-ink hover:text-accent transition-colors">Try Sift</Link></li>
              <li><a href="#architecture" className="text-ink hover:text-accent transition-colors">How research gets done</a></li>
              <li><a href="#stack" className="text-ink hover:text-accent transition-colors">Under the hood</a></li>
            </ul>
          </nav>
          <nav aria-label="Project" className="text-[15px]">
            <div className="font-mono text-xs uppercase tracking-widest text-muted">Project</div>
            <ul className="mt-4 space-y-3">
              <li><a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="text-ink hover:text-accent transition-colors">GitHub</a></li>
              <li><a href="https://arxiv.org/abs/2210.03629" target="_blank" rel="noopener noreferrer" className="text-ink hover:text-accent transition-colors">The ReAct paper</a></li>
            </ul>
          </nav>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-6 py-5 text-sm text-muted sm:flex-row">
            <span>© 2026 Moksh. Built with Next.js, FastAPI and LangGraph.</span>
            <span className="font-mono text-xs uppercase tracking-widest">Open source</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
