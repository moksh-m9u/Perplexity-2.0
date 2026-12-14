"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import ThemeToggle from "./ThemeToggle"

const links = [
    { href: "/", label: "Home" },
    { href: "/chat", label: "Try now" },
]

const Header = () => {
    const pathname = usePathname()

    return (
        <header className="sticky top-0 flex items-center justify-between px-5 sm:px-8 h-[72px] border-b border-line bg-paper/80 backdrop-blur-md z-20 shrink-0">
            <Link href="/" className="font-serif text-4xl tracking-tight text-ink">
                Sift<span className="text-accent">.</span>
            </Link>

            <nav className="flex items-center gap-3" aria-label="Main"><div className="flex items-center rounded-full border border-line bg-soft p-1">
                {links.map(({ href, label }) => {
                    const active = pathname === href
                    return (
                        <Link
                            key={href}
                            href={href}
                            aria-current={active ? "page" : undefined}
                            className={`rounded-full px-4 py-1.5 text-[15px] font-medium transition-colors ${
                                active ? "bg-card text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"
                            }`}
                        >
                            {label}
                        </Link>
                    )
                })}
                </div>
                <ThemeToggle />
            </nav>
        </header>
    )
}

export default Header
