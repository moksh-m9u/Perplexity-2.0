"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import ThemeToggle from "./ThemeToggle"

const links = [
    { href: "/", label: "HOME" },
    { href: "/chat", label: "CHAT" },
]

const Header = () => {
    const pathname = usePathname()

    return (
        <header className="relative flex items-center justify-between px-4 sm:px-8 py-5 bg-gradient-to-r from-[#4A3F71] to-[#5E507F] dark:from-[#2a2447] dark:to-[#3a3158] z-10">
            <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>

            <Link href="/" className="flex items-center relative ml-2">
                <div className="absolute -left-3 top-1/2 transform -translate-y-1/2 w-1.5 h-6 bg-teal-400 rounded-full opacity-80"></div>
                <span className="font-bold text-white text-xl tracking-tight">Sift</span>
            </Link>

            <nav className="flex items-center space-x-1">
                {links.map(({ href, label }) => {
                    const active = pathname === href
                    return (
                        <Link
                            key={href}
                            href={href}
                            aria-current={active ? "page" : undefined}
                            className={`text-xs px-4 py-2 font-medium rounded-lg transition-all duration-200 ${
                                active
                                    ? "text-white bg-white/10 hover:bg-white/15"
                                    : "text-white/80 hover:text-white hover:bg-white/10"
                            }`}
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
