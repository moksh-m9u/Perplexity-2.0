"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// A draggable whiteboard of the agent loop. Edges are recomputed from the node
// positions on every move, so the arrows follow the boxes around.

type NodeId = "q" | "m" | "s" | "o" | "a" | "k"
type Node = { x: number; y: number; w: number; h: number; title: string; sub: string; icon: IconId; accent?: boolean }
type IconId = "q" | "m" | "s" | "o" | "a" | "k"

const ICONS: Record<IconId, React.ReactNode> = {
    q: <><circle cx="12" cy="12" r="9.5" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7" /><circle cx="12" cy="17" r=".6" fill="currentColor" /></>,
    m: <><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" /></>,
    s: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
    o: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
    k: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>,
    a: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
}

const W = 1200
const H = 420

const START: Record<NodeId, Node> = {
    q: { x: 70, y: 172, w: 190, h: 70, title: "Question", sub: "USER", icon: "q" },
    m: { x: 450, y: 162, w: 270, h: 90, title: "Model", sub: "GPT-OSS-120B · PLAN", icon: "m", accent: true },
    s: { x: 690, y: 36, w: 220, h: 64, title: "Search tool", sub: "TAVILY · MAX 3 PER TURN", icon: "s" },
    o: { x: 260, y: 36, w: 220, h: 64, title: "Observe", sub: "RESULTS → CONTEXT", icon: "o" },
    a: { x: 940, y: 172, w: 190, h: 70, title: "Answer", sub: "STREAMED", icon: "a" },
    k: { x: 450, y: 320, w: 270, h: 70, title: "Memory", sub: "PGVECTOR + ENTITY STATE", icon: "k" },
}

const EDGES: { from: NodeId; to: NodeId; label?: string; accent?: boolean; dashed?: boolean; labelT?: number; right?: boolean; fs?: number[]; ts?: number[]; both?: boolean }[] = [
    { from: "q", to: "m" },
    { from: "m", to: "a", label: "ENOUGH EVIDENCE", labelT: 0.5 },
    { from: "m", to: "s", label: "NEEDS EVIDENCE", accent: true, labelT: 0.5, right: true, fs: [0], ts: [2] },
    { from: "s", to: "o", fs: [3, 2], ts: [1, 2] },
    { from: "m", to: "k", label: "RECALL · SAVE FACTS", both: true, fs: [2], ts: [0], labelT: 0.5, right: true },
    { from: "o", to: "m", label: "SEARCH AGAIN?", accent: true, dashed: true, labelT: 0.5, fs: [2], ts: [3] },
]

type Side = { x: number; y: number; nx: number; ny: number }

// Four fixed anchors per box: the midpoint of each side, plus the outward normal.
const sides = (n: Node): Side[] => [
    { x: n.x + n.w / 2, y: n.y, nx: 0, ny: -1 },
    { x: n.x + n.w, y: n.y + n.h / 2, nx: 1, ny: 0 },
    { x: n.x + n.w / 2, y: n.y + n.h, nx: 0, ny: 1 },
    { x: n.x, y: n.y + n.h / 2, nx: -1, ny: 0 },
]

// Pick the two closest side midpoints. The anchors never slide along a side;
// only the curve between them reshapes (like Obsidian canvas connections).
function connect(a: Node, b: Node, used: Set<string>, ida: string, idb: string, fs?: number[], ts?: number[]) {
    let best: [number, number] = [0, 0]
    let bestScore = Infinity
    const A = sides(a)
    const B = sides(b)
    for (let i = 0; i < 4; i++) {
        if (fs && !fs.includes(i)) continue
        for (let j = 0; j < 4; j++) {
            if (ts && !ts.includes(j)) continue
            // Prefer the closest pair, but avoid piling several arrows onto one anchor.
            const d = Math.hypot(A[i].x - B[j].x, A[i].y - B[j].y)
            const score = d + (used.has(`${ida}:${i}`) ? 25 : 0) + (used.has(`${idb}:${j}`) ? 25 : 0)
            if (score < bestScore) { bestScore = score; best = [i, j] }
        }
    }
    used.add(`${ida}:${best[0]}`)
    used.add(`${idb}:${best[1]}`)
    const p1 = A[best[0]]
    const p2 = B[best[1]]
    const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y)
    const k = Math.max(50, dist * 0.45)
    const c1 = { x: p1.x + p1.nx * k, y: p1.y + p1.ny * k }
    const c2 = { x: p2.x + p2.nx * k, y: p2.y + p2.ny * k }
    return { p1, p2, c1, c2 }
}

const bez = (t: number, a: number, b: number, c: number, d: number) =>
    (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d

const LoopBoard = () => {
    const [nodes, setNodes] = useState(START)
    const [active, setActive] = useState<NodeId | null>(null)
    const [moved, setMoved] = useState(false)
    const [still, setStill] = useState(true)
    useEffect(() => { setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches) }, [])
    const svgRef = useRef<SVGSVGElement>(null)
    const grab = useRef<{ id: NodeId; dx: number; dy: number } | null>(null)

    const toSvg = useCallback((e: React.PointerEvent) => {
        const svg = svgRef.current!
        const pt = svg.createSVGPoint()
        pt.x = e.clientX
        pt.y = e.clientY
        return pt.matrixTransform(svg.getScreenCTM()!.inverse())
    }, [])

    const clamp = (id: NodeId, x: number, y: number) => ({
        x: Math.max(4, Math.min(W - nodes[id].w - 4, x)),
        y: Math.max(4, Math.min(H - nodes[id].h - 4, y)),
    })

    const onDown = (id: NodeId) => (e: React.PointerEvent) => {
        const p = toSvg(e)
        grab.current = { id, dx: p.x - nodes[id].x, dy: p.y - nodes[id].y }
        setActive(id)
        ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    }
    const onMove = (e: React.PointerEvent) => {
        const g = grab.current
        if (!g) return
        const p = toSvg(e)
        const next = clamp(g.id, p.x - g.dx, p.y - g.dy)
        setNodes((prev) => ({ ...prev, [g.id]: { ...prev[g.id], ...next } }))
        setMoved(true)
    }
    const onUp = () => {
        grab.current = null
        setActive(null)
    }
    const onKey = (id: NodeId) => (e: React.KeyboardEvent) => {
        const step = e.shiftKey ? 30 : 10
        const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
        const v = d[e.key]
        if (!v) return
        e.preventDefault()
        const next = clamp(id, nodes[id].x + v[0], nodes[id].y + v[1])
        setNodes((prev) => ({ ...prev, [id]: { ...prev[id], ...next } }))
        setMoved(true)
    }

    return (
        <div className="relative overflow-x-auto rounded-2xl border border-line bg-card"
             style={{ backgroundImage: "radial-gradient(var(--line) 1.2px, transparent 1.2px)", backgroundSize: "22px 22px" }}>
                <svg
                    ref={svgRef}
                    viewBox={`0 0 ${W} ${H}`}
                    role="group"
                    aria-label="Interactive agent loop diagram. A question goes to the model. The model reads and writes memory. The model either calls the search tool, observes the results and loops back, or writes the streamed answer. Boxes can be dragged or moved with the arrow keys."
                    className="block w-full h-auto min-w-[900px] select-none touch-none"
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onUp}
                >
                    <defs>
                        <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                            <path d="M0 0L10 5L0 10z" fill="var(--muted)" />
                        </marker>
                        <marker id="arrA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                            <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
                        </marker>
                    </defs>

                    {(() => { const used = new Set<string>(); return EDGES.map((e, i) => {
                        const { p1, p2, c1, c2 } = connect(nodes[e.from], nodes[e.to], used, e.from, e.to, e.fs, e.ts)
                        const t = e.labelT ?? 0.5
                        const lx = bez(t, p1.x, c1.x, c2.x, p2.x)
                        const ly = bez(t, p1.y, c1.y, c2.y, p2.y)
                        const col = e.accent ? "var(--accent)" : "var(--muted)"
                        return (
                            <g key={i}>
                                <path
                                    d={`M${p1.x} ${p1.y} C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p2.x} ${p2.y}`}
                                    fill="none"
                                    stroke={col}
                                    strokeWidth={1.6}
                                    strokeLinecap="round"
                                    strokeDasharray={e.dashed ? "7 6" : undefined}
                                    markerEnd={e.accent ? "url(#arrA)" : "url(#arr)"}
                                    markerStart={e.both ? "url(#arr)" : undefined}
                                />
                                {!still && (
                                    <circle r={3.2} fill={col} opacity={0.9}>
                                        <animateMotion dur={`${3.2 + i * 0.35}s`} repeatCount="indefinite" begin={`${i * 0.6}s`}
                                            path={`M${p1.x} ${p1.y} C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p2.x} ${p2.y}`} />
                                    </circle>
                                )}
                                {e.label && (
                                    <text x={e.right ? lx + 16 : lx} y={e.right ? ly + 4 : ly - 12} textAnchor={e.right ? "start" : "middle"} fontSize="9.5" fill={col}
                                          fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.8"
                                          style={{ paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 5 }}>
                                        {e.label}
                                    </text>
                                )}
                            </g>
                        )
                    }) })()}

                    {(Object.keys(nodes) as NodeId[]).map((id) => {
                        const n = nodes[id]
                        const on = active === id
                        return (
                            <g
                                key={id}
                                tabIndex={0}
                                role="button"
                                aria-label={`${n.title}, ${n.sub}. Drag or use arrow keys to move.`}
                                onPointerDown={onDown(id)}
                                onKeyDown={onKey(id)}
                                style={{ cursor: on ? "grabbing" : "grab", outline: "none" }}
                                className="focus-visible:[&>rect]:stroke-[var(--ink)]"
                            >
                                <rect x={n.x + 3} y={n.y + 5} width={n.w} height={n.h} rx={10} fill="var(--ink)" opacity={on ? 0.18 : 0.08} />
                                <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={10}
                                      fill="var(--card)" stroke={n.accent ? "var(--accent)" : "var(--ink)"}
                                      strokeWidth={n.accent ? 1.8 : 1.2} />
                                <rect x={n.x + 12} y={n.y + n.h / 2 - 17} width={34} height={34} rx={9}
                                      fill={n.accent ? "var(--accent)" : "var(--soft)"} pointerEvents="none" />
                                <g transform={`translate(${n.x + 12 + 7} ${n.y + n.h / 2 - 17 + 7}) scale(0.83)`} pointerEvents="none"
                                   fill="none" stroke={n.accent ? "var(--accent-ink)" : "var(--ink)"} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                    {ICONS[n.icon]}
                                </g>
                                <text x={n.x + 56} y={n.y + n.h / 2 - 1} fontSize="16" fontWeight={600} fill="var(--ink)" letterSpacing="-0.5"
                                      fontFamily="var(--font-geist-sans), Arial, sans-serif" pointerEvents="none">
                                    {n.title}
                                </text>
                                <text x={n.x + 56} y={n.y + n.h / 2 + 14} fontSize="9.5" fill="var(--muted)"
                                      fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.6" pointerEvents="none">
                                    {n.sub}
                                </text>
                            </g>
                        )
                    })}
                </svg>
            <button
                type="button"
                onClick={() => { setNodes(START); setMoved(false) }}
                aria-label="Reset diagram"
                title="Reset"
                className={`absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full border border-line bg-card text-muted shadow-sm transition hover:text-ink hover:border-ink ${moved ? "opacity-100" : "opacity-50"}`}
            >
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                    <path d="M21 3v5h-5" />
                    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                    <path d="M8 16H3v5" />
                </svg>
            </button>
        </div>
    )
}


// Phones get a vertical layout of the same diagram (the board needs ~900px). Same boxes,
// icons and curved, animated arrows; it is just laid out top to bottom and is not draggable.
const MW = 360
const MH = 600
const MNODES: { id: IconId; x: number; y: number; w: number; h: number; title: string; sub: string; accent?: boolean }[] = [
    { id: "q", x: 30, y: 8, w: 160, h: 56, title: "Question", sub: "USER" },
    { id: "k", x: 202, y: 8, w: 128, h: 56, title: "Memory", sub: "PGVECTOR" },
    { id: "m", x: 30, y: 118, w: 300, h: 72, title: "Model", sub: "GPT-OSS-120B · PLAN", accent: true },
    { id: "s", x: 30, y: 262, w: 170, h: 56, title: "Search tool", sub: "TAVILY · MAX 3" },
    { id: "o", x: 30, y: 386, w: 170, h: 56, title: "Observe", sub: "RESULTS → CONTEXT" },
    { id: "a", x: 30, y: 520, w: 300, h: 56, title: "Answer", sub: "STREAMED" },
]
const MEDGES: { d: string; accent?: boolean; dashed?: boolean; both?: boolean }[] = [
    { d: "M115 64 L115 118" },
    { d: "M272 118 L272 64", both: true },
    { d: "M115 190 L115 262", accent: true },
    { d: "M115 318 L115 386" },
    { d: "M200 414 C 362 414, 366 154, 330 154", accent: true, dashed: true },
    { d: "M30 154 C 2 154, 2 548, 30 548" },
]
const MLABELS: { x: number; y: number; t: string[]; end?: boolean; accent?: boolean }[] = [
    { x: 262, y: 94, t: ["RECALL · SAVE"], end: true },
    { x: 125, y: 228, t: ["NEEDS", "EVIDENCE"], accent: true },
    { x: 252, y: 304, t: ["SEARCH AGAIN?"], accent: true },
    { x: 44, y: 482, t: ["ENOUGH EVIDENCE"] },
]

function LoopStack() {
    return (
        <div className="rounded-2xl border border-line bg-card"
             style={{ backgroundImage: "radial-gradient(var(--line) 1.2px, transparent 1.2px)", backgroundSize: "22px 22px" }}>
            <svg viewBox={`0 0 ${MW} ${MH}`} className="block h-auto w-full select-none" role="img"
                 aria-label="Agent loop diagram. A question goes to the model, which reads and writes memory. The model either searches, observes the results and loops back, or writes the streamed answer.">
                <defs>
                    <marker id="marr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                        <path d="M0 0L10 5L0 10z" fill="var(--muted)" />
                    </marker>
                    <marker id="marrA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                        <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
                    </marker>
                </defs>
                {MEDGES.map((e, i) => {
                    const col = e.accent ? "var(--accent)" : "var(--muted)"
                    return (
                        <g key={i}>
                            <path d={e.d} fill="none" stroke={col} strokeWidth={1.6} strokeLinecap="round"
                                  strokeDasharray={e.dashed ? "7 6" : undefined}
                                  markerEnd={e.accent ? "url(#marrA)" : "url(#marr)"}
                                  markerStart={e.both ? "url(#marr)" : undefined} />
                            <circle r={3.2} fill={col} opacity={0.9} className="motion-reduce:hidden">
                                <animateMotion dur={`${3.2 + i * 0.35}s`} repeatCount="indefinite" begin={`${i * 0.6}s`} path={e.d} />
                            </circle>
                        </g>
                    )
                })}
                {MLABELS.map((l, i) => (
                    <text key={i} x={l.x} y={l.y} textAnchor={l.end ? "end" : "start"} fontSize="9.5" fill={l.accent ? "var(--accent)" : "var(--muted)"}
                          fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.8"
                          style={{ paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 5 }}>
                        {l.t.map((line, j) => <tspan key={j} x={l.x} dy={j === 0 ? 0 : 12}>{line}</tspan>)}
                    </text>
                ))}
                {MNODES.map((n) => (
                    <g key={n.id}>
                        <rect x={n.x + 3} y={n.y + 5} width={n.w} height={n.h} rx={10} fill="var(--ink)" opacity={0.08} />
                        <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={10} fill="var(--card)"
                              stroke={n.accent ? "var(--accent)" : "var(--ink)"} strokeWidth={n.accent ? 1.8 : 1.2} />
                        <rect x={n.x + 12} y={n.y + n.h / 2 - 17} width={34} height={34} rx={9} fill={n.accent ? "var(--accent)" : "var(--soft)"} />
                        <g transform={`translate(${n.x + 19} ${n.y + n.h / 2 - 10}) scale(0.83)`} fill="none"
                           stroke={n.accent ? "var(--accent-ink)" : "var(--ink)"} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            {ICONS[n.id]}
                        </g>
                        <text x={n.x + 56} y={n.y + n.h / 2 - 1} fontSize="16" fontWeight={600} fill="var(--ink)" letterSpacing="-0.5"
                              fontFamily="var(--font-geist-sans), Arial, sans-serif">{n.title}</text>
                        <text x={n.x + 56} y={n.y + n.h / 2 + 14} fontSize="9" fill="var(--muted)"
                              fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.6">{n.sub}</text>
                    </g>
                ))}
            </svg>
        </div>
    )
}

const AgentLoop = () => (
    <>
        <div className="sm:hidden"><LoopStack /></div>
        <div className="hidden sm:block"><LoopBoard /></div>
    </>
)

export default AgentLoop
