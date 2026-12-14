"use client"

import { useEffect, useRef, useState } from "react"

// A ReAct run replayed one step at a time: Thought, Act, Observe, Thought, Act, Answer.
// Each line types itself out in order. Starts when scrolled into view and loops.

type Kind = "Thought" | "Act" | "Observe" | "Answer"
const STEPS: { k: Kind; text: string }[] = [
    { k: "Thought", text: "I need current figures, so I should search." },
    { k: "Act", text: 'search("pgvector vs dedicated vector db")' },
    { k: "Observe", text: "15 results. Plenty on features, nothing on write throughput." },
    { k: "Thought", text: "That gap matters. Search once more." },
    { k: "Act", text: 'search("pgvector write throughput benchmark")' },
    { k: "Observe", text: "Found benchmarks. Enough evidence now." },
    { k: "Answer", text: "pgvector is fine to a few million vectors, then consider a dedicated store." },
]

const CHIP: Record<Kind, string> = {
    Thought: "border-line text-muted",
    Act: "border-accent bg-accent/10 text-accent",
    Observe: "border-ink/30 text-ink",
    Answer: "border-ink bg-ink text-paper",
}

export default function ReactTrace() {
    const box = useRef<HTMLDivElement>(null)
    const [shown, setShown] = useState(0) // finished lines
    const [chars, setChars] = useState(0) // characters typed on the current line
    const [started, setStarted] = useState(false)

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setShown(STEPS.length)
            return
        }
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStarted(true); io.disconnect() } }, { threshold: 0.35 })
        if (box.current) io.observe(box.current)
        return () => io.disconnect()
    }, [])

    useEffect(() => {
        if (!started) return
        let dead = false
        const timers: number[] = []
        const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)))
        ;(async () => {
            while (!dead) {
                setShown(0); setChars(0)
                await wait(500)
                for (let i = 0; i < STEPS.length && !dead; i++) {
                    const { k, text } = STEPS[i]
                    if (k === "Observe") await wait(650) // the tool is "running"
                    const speed = k === "Act" ? 22 : 16
                    for (let c = 1; c <= text.length && !dead; c++) {
                        setChars(c)
                        await wait(speed)
                    }
                    setShown(i + 1); setChars(0)
                    await wait(k === "Act" ? 300 : 450)
                }
                await wait(4500)
            }
        })()
        return () => { dead = true; timers.forEach(clearTimeout) }
    }, [started])

    return (
        <div ref={box} className="rounded-xl border border-line bg-paper p-5" aria-label="A ReAct run: thought, act, observe, repeated until the answer">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted">
                <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                Reason · Act · Observe
            </div>
            <ol className="min-h-[340px] space-y-3">
                {STEPS.map((s, i) => {
                    if (i > shown) return null
                    const typing = i === shown
                    const text = typing ? s.text.slice(0, chars) : s.text
                    if (typing && chars === 0 && s.k !== "Observe") return null
                    return (
                        <li key={i} className="grid grid-cols-[5.25rem_1fr] items-start gap-3 animate-[page-in_0.35s_ease-out_both]">
                            <span className={`mt-0.5 w-fit rounded-md border px-2 py-0.5 text-center text-[11px] font-semibold uppercase tracking-wider ${CHIP[s.k]}`}>{s.k}</span>
                            <span className={s.k === "Act" ? "font-mono text-[14px] leading-6 text-accent" : s.k === "Answer" ? "text-[15.5px] font-medium leading-6 text-ink" : "text-[15.5px] leading-6 text-ink"}>
                                {text}
                                {typing && <span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-pulse bg-accent" />}
                            </span>
                        </li>
                    )
                })}
            </ol>
        </div>
    )
}
