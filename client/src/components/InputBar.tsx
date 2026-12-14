import type React from "react"

interface InputBarProps {
    currentMessage: string
    setCurrentMessage: (value: string) => void
    onSubmit: (e: React.FormEvent<HTMLFormElement>) => void
}

const InputBar = ({ currentMessage, setCurrentMessage, onSubmit }: InputBarProps) => {
    return (
        <form onSubmit={onSubmit} className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-card p-2.5 pl-5 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.25)] transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
                <input
                    type="text"
                    placeholder="Ask a research question"
                    maxLength={2000}
                    value={currentMessage}
                    onChange={(e) => setCurrentMessage(e.target.value)}
                    aria-label="Research question"
                    className="flex-grow bg-transparent py-2.5 text-lg text-ink placeholder:text-muted focus:outline-none"
                />
                <button
                    type="submit"
                    disabled={!currentMessage.trim()}
                    aria-label="Send"
                    className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 19V5M5 12l7-7 7 7" />
                    </svg>
                </button>
            </div>
        </form>
    )
}

export default InputBar
