import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import type { Message, SearchInfo } from '@/types';

// Models (GPT-OSS in particular) often emit narrow or non-breaking spaces between
// words. Browsers draw them so tightly that words look glued together
// ("ofDecember2026"), so turn them into ordinary spaces before rendering.
const normalizeSpaces = (text: string) =>
    text.replace(/[\u00A0\u2007\u2009\u200A\u202F\u205F]/g, ' ');

// Sanitizer rules: the default safe list minus images. Model output can be steered
// by web pages, and an image URL is a way to leak conversation text to another site.
const sanitizeSchema = {
    ...defaultSchema,
    tagNames: (defaultSchema.tagNames ?? []).filter((tag) => tag !== 'img'),
};

const Typing = () => (
    <div className="flex items-center gap-1.5 py-1" aria-label="Thinking">
        {[0, 200, 400].map((d) => (
            <span key={d} className="h-2 w-2 rounded-full bg-accent animate-pulse" style={{ animationDelay: `${d}ms`, animationDuration: "1s" }} />
        ))}
    </div>
);

const host = (u: unknown) => {
    const str = typeof u === 'string' ? u : JSON.stringify(u);
    try { return new URL(str).hostname.replace(/^www\./, ''); } catch { return str.slice(0, 32); }
};

const Chip = ({ children }: { children: React.ReactNode }) => (
    <span className="inline-flex max-w-full items-center break-words rounded-md border border-line bg-soft px-2.5 py-1 font-mono text-[13px] text-ink">
        {children}
    </span>
);

const Steps = ({ info, active }: { info?: SearchInfo; active: boolean }) => {
    if (!info || !info.stages || info.stages.length === 0) return null;
    const urls = Array.isArray(info.urls) ? info.urls : [];
    return (
        <div className="mb-5 rounded-xl border border-line bg-card/70 px-5 py-4">
            <div className="mb-3 font-mono text-xs uppercase tracking-widest text-muted">
                {active ? 'Researching' : 'Research steps'}
            </div>
            <ol className="relative space-y-4 border-l border-line pl-5 text-base text-ink">
                {info.stages.includes('searching') && (
                    <li className="relative">
                        <span className="absolute -left-[26px] top-2 h-2.5 w-2.5 rounded-full bg-accent" />
                        <div className="font-medium">Searching the web</div>
                        <div className="mt-2"><Chip>⌕ {info.query}</Chip></div>
                    </li>
                )}
                {info.stages.includes('reading') && (
                    <li className="relative">
                        <span className="absolute -left-[26px] top-2 h-2.5 w-2.5 rounded-full bg-accent" />
                        <div className="font-medium">Reading {urls.length ? `${urls.length} sources` : ''}</div>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {urls.map((u, i) => <Chip key={i}>{host(u)}</Chip>)}
                        </div>
                    </li>
                )}
                {info.stages.includes('writing') && (
                    <li className="relative">
                        <span className="absolute -left-[26px] top-2 h-2.5 w-2.5 rounded-full bg-accent" />
                        <div className="font-medium">Writing answer</div>
                    </li>
                )}
                {info.stages.includes('error') && (
                    <li className="relative">
                        <span className="absolute -left-[26px] top-2 h-2.5 w-2.5 rounded-full bg-red-500" />
                        <div className="font-medium">Search error</div>
                        <div className="mt-1 text-sm text-muted">{info.error || 'An error occurred during search.'}</div>
                    </li>
                )}
            </ol>
        </div>
    );
};

const MessageArea = ({ messages, compact = false }: { messages: Message[]; compact?: boolean }) => {
    const boxRef = React.useRef<HTMLDivElement>(null);
    const stick = React.useRef(true);
    const touching = React.useRef(false);
    const lastCount = React.useRef(0);
    const near = () => {
        const el = boxRef.current;
        return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    };
    // Follow the stream only while the reader is at the bottom. Any upward gesture (finger
    // drag, wheel, arrow keys) pauses it at once, so the stream never fights a scroll in
    // progress; getting back to the bottom resumes it. A new question always jumps down.
    const pause = () => { stick.current = false; };
    const onScroll = () => {
        const el = boxRef.current;
        if (!el) return;
        if (near()) stick.current = true;
        else if (el.scrollHeight - el.scrollTop - el.clientHeight > 160) stick.current = false;
    };
    const onTouchStart = () => { touching.current = true; };
    const onTouchEnd = () => { touching.current = false; stick.current = near(); };
    React.useEffect(() => {
        const el = boxRef.current;
        if (!el) return;
        if (messages.length !== lastCount.current) {
            if (messages[messages.length - 1]?.isUser || messages.length === 2) stick.current = true;
            lastCount.current = messages.length;
        }
        // Never move the scroll position under a finger that is still down.
        if (stick.current && !touching.current) el.scrollTop = el.scrollHeight;
    }, [messages]);

    return (
        <div ref={boxRef} onScroll={onScroll}
             onTouchStart={onTouchStart} onTouchMove={pause} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}
             onWheel={(e) => { if (e.deltaY < 0) pause(); }}
             onKeyDown={(e) => { if (['ArrowUp', 'PageUp', 'Home'].includes(e.key)) pause(); }}
             className="relative flex-grow overflow-y-auto" style={{ minHeight: 0 }}>
            <div className={`mx-auto w-full max-w-3xl ${compact ? "px-4 pt-5 pb-4" : "px-5 pt-8 pb-6"}`}>
                {messages.map((message) =>
                    message.isUser ? (
                        <h2 key={message.id} className={`mt-10 mb-6 border-t border-line pt-8 font-display ${compact ? "text-2xl" : "text-3xl sm:text-4xl"} leading-tight tracking-tight text-ink first:mt-0 first:border-0 first:pt-0`}>
                            {message.content}
                        </h2>
                    ) : (
                        <div key={message.id} className="mb-6">
                            <Steps info={message.searchInfo} active={!!message.isLoading || !message.searchInfo?.stages?.includes('writing')} />
                            {message.isLoading ? (
                                <Typing />
                            ) : message.content ? (
                                <div className={`${compact ? "text-[15px] leading-[1.7]" : "text-[17px] leading-[1.75]"} text-ink`}>
                                    <ReactMarkdown
                                        // Tables need GFM. Raw HTML (the model writes <br> inside table cells)
                                        // is parsed and then sanitized, so scripts and event handlers are dropped.
                                        remarkPlugins={[remarkGfm]}
                                        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
                                        components={{
                                                code({ node, className, children, ...props }) {
                                                    const match = /language-(\w+)/.exec(className || '');
                                                    const isInline = !match && !String(children).includes('\n');
                                                    return isInline ? (
                                                        <code className="bg-soft px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                                                            {children}
                                                        </code>
                                                    ) : (
                                                        <SyntaxHighlighter
                                                            style={oneDark}
                                                            language={match ? match[1] : 'text'}
                                                            PreTag="div"
                                                            className="rounded-md my-2 text-sm"
                                                        >
                                                            {String(children).replace(/\n$/, '')}
                                                        </SyntaxHighlighter>
                                                    );
                                                },
                                                p: ({ children }) => <p className="mb-4 last:mb-0">{children}</p>,
                                                ul: ({ children }) => <ul className="list-disc pl-6 mb-4">{children}</ul>,
                                                ol: ({ children }) => <ol className="list-decimal pl-6 mb-4">{children}</ol>,
                                                li: ({ children }) => <li className="mb-1">{children}</li>,
                                                h1: ({ children }) => <h1 className="font-display text-2xl mt-6 mb-3">{children}</h1>,
                                                h2: ({ children }) => <h2 className="font-display text-xl mt-5 mb-2">{children}</h2>,
                                                h3: ({ children }) => <h3 className="font-display text-lg mt-4 mb-2">{children}</h3>,
                                                a: ({ href, children }) => <a href={href} className="text-accent underline" target="_blank" rel="noopener noreferrer">{children}</a>,
                                                table: ({ children }) => (
                                                    <div className="overflow-x-auto my-3 rounded-md border border-line">
                                                        <table className="min-w-full border-collapse text-sm">{children}</table>
                                                    </div>
                                                ),
                                                thead: ({ children }) => <thead className="bg-soft">{children}</thead>,
                                                th: ({ children }) => <th className="px-3 py-2 text-left font-semibold border-b border-line whitespace-nowrap">{children}</th>,
                                                td: ({ children }) => <td className="px-3 py-2 align-top border-t border-line min-w-[9rem]">{children}</td>,
                                                hr: () => <hr className="my-4 border-line" />,
                                                pre: ({ children }) => <>{children}</>,
                                                blockquote: ({ children }) => <blockquote className="border-l-4 border-line pl-3 italic my-2">{children}</blockquote>,
                                            }}
                                    >
                                        {normalizeSpaces(message.content)}
                                    </ReactMarkdown>
                                </div>
                            ) : (
                                <Typing />
                            )}
                        </div>
                    )
                )}
            </div>
        </div>
    );
};

export default MessageArea;
