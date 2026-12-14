"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import InputBar from "./InputBar"
import MessageArea from "./MessageArea"
import type { Message } from "@/types"

// A scripted, illustrative run shown inside a browser frame. It renders the real chat
// components (InputBar, MessageArea), so it looks exactly like /chat: the empty
// prompt screen, a fast-typed question, research steps appearing live, then the
// streamed answer. The script is made up and never calls the backend. When it ends, or
// as soon as the visitor clicks the box, they can type a real question and send it to /chat.

const QUESTION = "How do LangGraph and CrewAI differ for tool-calling agents?"
const SEARCH_1 = "langgraph vs crewai tool calling"
const URLS_1 = ["https://langchain-ai.github.io/langgraph", "https://docs.crewai.com/concepts", "https://blog.langchain.dev/agents"]
const SEARCH_2 = "crewai langgraph state management comparison"
const URLS_2 = ["https://github.com/crewAIInc/crewAI", "https://medium.com/agents", "https://docs.crewai.com/flows"]
const ANSWER =
    "LangGraph models an agent as an explicit state graph, so you control every transition and can loop back to a tool call whenever the model needs more evidence.\n\nCrewAI starts from roles and tasks and hides most of that control flow, which is quicker to set up but harder to steer.\n\n**Pick LangGraph** when you need precise routing and recovery. **Pick CrewAI** when a role-based pipeline is enough."

const SUGGESTIONS = [
    "How do mixture-of-experts models route tokens?",
    "What are the trade-offs of pgvector vs a dedicated vector database?",
    "Summarise recent approaches to evaluating RAG systems",
]

export default function HeroTrace() {
    const router = useRouter()
    const [typed, setTyped] = useState("") // what the script is typing
    const [mine, setMine] = useState("") // what the visitor is typing
    const lastTypeAt = useRef(0)
    const [messages, setMessages] = useState<Message[]>([])
    const timers = useRef<number[]>([])

    const go = (q: string) => { if (q.trim()) router.push(`/chat?q=${encodeURIComponent(q.trim())}`) }
    const onType = (v: string) => { lastTypeAt.current = Date.now(); setMine(v) }

    // The script never stops for the visitor. While they are actively typing it waits on the
    // finished answer; once they stop for a few seconds it carries on and loops again.
    useEffect(() => {
        const later = (ms: number, fn: () => void) => {
            timers.current.push(window.setTimeout(fn, ms))
        }
        const clear = () => {
            timers.current.forEach((t) => { clearTimeout(t); clearInterval(t) })
            timers.current = []
        }
        const ai = (over: Partial<Message>): Message => ({ id: 2, content: "", isUser: false, type: "message", ...over })
        const user: Message = { id: 1, content: QUESTION, isUser: true, type: "message" }
        const setAi = (m: Message) => setMessages([user, m])
        const info = (stages: string[], query: string, urls: string[]) => ({ stages, query, urls })

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setMessages([user, ai({ content: ANSWER, searchInfo: info(["searching", "reading", "writing"], SEARCH_2, URLS_2) })])
            return
        }

        const typing = () => Date.now() - lastTypeAt.current < 4000
        const run = () => {
            if (typing()) { later(1000, run); return }
            setTyped("")
            setMessages([])
            let t = 900

            // Typing is fast, like someone who knows what they want to ask.
            for (let i = 1; i <= QUESTION.length; i++) {
                later(t + i * 24, () => setTyped(QUESTION.slice(0, i)))
            }
            t += QUESTION.length * 24 + 450

            later(t, () => { setTyped(""); setMessages([user, ai({ isLoading: true, searchInfo: info([], "", []) })]) })
            t += 800
            later(t, () => setAi(ai({ searchInfo: info(["searching"], SEARCH_1, []) })))
            t += 1200
            later(t, () => setAi(ai({ searchInfo: info(["searching", "reading"], SEARCH_1, URLS_1) })))
            t += 1500
            later(t, () => setAi(ai({ searchInfo: info(["searching"], SEARCH_2, []) })))
            t += 1200
            later(t, () => setAi(ai({ searchInfo: info(["searching", "reading"], SEARCH_2, URLS_2) })))
            t += 1500

            // Stream the answer a few characters at a time.
            later(t, () => {
                let n = 0
                const id = window.setInterval(() => {
                    n = Math.min(ANSWER.length, n + 3)
                    const done = n >= ANSWER.length
                    setAi(ai({
                        content: ANSWER.slice(0, n),
                        searchInfo: info(done ? ["searching", "reading", "writing"] : ["searching", "reading"], SEARCH_2, URLS_2),
                    }))
                    if (done) {
                        clearInterval(id)
                        // Hold on the finished answer while the visitor types, then hand back the
                        // empty prompt and replay.
                        const settle = () => {
                            if (typing()) { later(1000, settle); return }
                            later(3500, () => {
                                setMessages([]); setTyped("")
                                later(14000, run)
                            })
                        }
                        settle()
                    }
                }, 22)
                timers.current.push(id)
            })
        }

        run()
        return clear
    }, [])

    const empty = messages.length === 0

    return (
        <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]" aria-label="Illustration of a Sift research run. You can type your own question in the box.">
            <div className="flex items-center gap-3 border-b border-line bg-soft px-3 py-2.5 sm:px-4 sm:py-3">
                <div className="hidden gap-1.5 sm:flex" aria-hidden="true">
                    <span className="h-3 w-3 rounded-full bg-line" />
                    <span className="h-3 w-3 rounded-full bg-line" />
                    <span className="h-3 w-3 rounded-full bg-line" />
                </div>
                <div className="flex-1 rounded-md border border-line bg-card px-3 py-1 font-mono text-xs text-muted">sift-steel.vercel.app/chat</div>
            </div>

            {/* Same screens as /chat. The InputBar stays in one place in the tree so it keeps
                focus while the script switches between the prompt screen and the answer. */}
            <div className="relative flex h-[560px] flex-col bg-paper sm:h-[540px]">
                {empty ? (
                    <div className="relative flex flex-1 flex-col justify-end px-2 pb-1">
                        <div className="glow pointer-events-none absolute inset-x-0 top-0 h-[220px]" />
                        <div className="relative mx-auto w-full max-w-xl">
                            <p className="mx-auto flex w-fit items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-muted shadow-sm">
                                <span className="h-2 w-2 rounded-full bg-accent" />
                                Agentic research
                            </p>
                            <h3 className="mt-4 text-center font-display text-[28px] sm:text-3xl leading-[1.05] text-ink text-balance">
                                What do you want to <em className="text-accent">dig into?</em>
                            </h3>
                        </div>
                    </div>
                ) : (
                    <MessageArea messages={messages} compact />
                )}
                <div className="mx-auto w-full max-w-xl shrink-0">
                    <InputBar
                        currentMessage={mine || (empty ? typed : "")}
                        setCurrentMessage={onType}
                        onSubmit={(e) => { e.preventDefault(); go(mine) }}
                    />
                </div>
                {empty ? (
                    <div className="mx-auto w-full max-w-xl flex-1 px-4 pb-2">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {SUGGESTIONS.map((q, i) => (
                                <button key={q} type="button" onClick={() => go(q)} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 text-left shadow-sm transition hover:border-accent sm:flex-col sm:items-start sm:gap-0 sm:p-3">
                                    <span className="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">Try {i + 1}</span>
                                    <span className="text-[12.5px] font-medium leading-snug text-ink sm:mt-2">{q}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    )
}
