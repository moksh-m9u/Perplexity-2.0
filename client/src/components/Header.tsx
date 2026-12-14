"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import ThemeToggle from "./ThemeToggle"

const links = [
    { href: "/", label: "Index" },
    { href: "/chat", label: "Research" },
]

const Header = () => {
    const pathname = usePathname()

    return (
        <header className="flex items-center justify-between px-5 sm:px-8 h-16 border-b border-line bg-paper z-10 shrink-0">
            <Link href="/" className="font-serif text-2xl tracking-tight text-ink">
                Sift<span className="text-accent">.</span>
            </Link>

            <nav className="flex items-center gap-1" aria-label="Main">
                {links.map(({ href, label }) => {
                    const active = pathname === href
                    return (
                        <Link
                            key={href}
                            href={href}
                            aria-current={active ? "page" : undefined}
                            className={`font-mono text-[11px] uppercase tracking-widest px-3 py-2 border-b ${
                                active ? "text-ink border-accent" : "text-muted border-transparent hover:text-ink"
                            } transition-colors`}
                        >
                            {label}
                        </Link>
                    )
                })}
                <ThemeToggle />
            </nav>
        </header>
    )
}

export default Header
