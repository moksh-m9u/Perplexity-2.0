// Diagram of the agent loop. Colours come from the theme variables so it follows light/dark.
const Box = ({ x, y, w, h, title, sub, accent }: { x: number; y: number; w: number; h: number; title: string; sub: string; accent?: boolean }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={10} fill="var(--paper)" stroke={accent ? "var(--accent)" : "var(--line)"} strokeWidth={accent ? 1.6 : 1.2} />
    <text x={x + w / 2} y={y + h / 2 - 3} textAnchor="middle" fontSize="15" fill="var(--ink)" fontFamily="var(--font-newsreader), Georgia, serif">{title}</text>
    <text x={x + w / 2} y={y + h / 2 + 15} textAnchor="middle" fontSize="10" fill="var(--muted)" fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.5">{sub}</text>
  </g>
);

const AgentLoop = () => (
  <svg viewBox="0 0 860 330" role="img" aria-label="Agent loop: a question goes to the model, which either calls the search tool and observes the results, looping back to the model, or writes the final streamed answer." className="w-full h-auto">
    <defs>
      <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0L10 5L0 10z" fill="var(--muted)" />
      </marker>
      <marker id="arrA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
      </marker>
    </defs>

    <Box x={10} y={125} w={130} h={60} title="Question" sub="USER" />
    <Box x={215} y={110} w={190} h={90} title="Model" sub="GPT-OSS-120B · PLAN" accent />
    <Box x={500} y={20} w={170} h={60} title="Search tool" sub="TAVILY · MAX 3" />
    <Box x={500} y={230} w={170} h={60} title="Observe" sub="RESULTS → CONTEXT" />
    <Box x={730} y={125} w={120} h={60} title="Answer" sub="STREAMED" />

    {/* question → model */}
    <path d="M140 155H213" stroke="var(--muted)" strokeWidth="1.3" fill="none" markerEnd="url(#arr)" />
    {/* model → search (needs evidence) */}
    <path d="M360 110C380 50 430 50 498 50" stroke="var(--accent)" strokeWidth="1.5" fill="none" markerEnd="url(#arrA)" />
    <text x={420} y={34} fontSize="10" fill="var(--accent)" fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.5">NEEDS EVIDENCE</text>
    {/* search → observe */}
    <path d="M585 80V228" stroke="var(--muted)" strokeWidth="1.3" fill="none" markerEnd="url(#arr)" />
    {/* observe → model (loop) */}
    <path d="M498 260C420 260 380 250 360 202" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="5 4" fill="none" markerEnd="url(#arrA)" />
    <text x={398} y={290} fontSize="10" fill="var(--accent)" fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.5">SEARCH AGAIN?</text>
    {/* model → answer */}
    <path d="M405 155H728" stroke="var(--muted)" strokeWidth="1.3" fill="none" markerEnd="url(#arr)" />
    <text x={560} y={148} fontSize="10" fill="var(--muted)" fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.5" textAnchor="middle">ENOUGH EVIDENCE</text>
  </svg>
);

export default AgentLoop;
