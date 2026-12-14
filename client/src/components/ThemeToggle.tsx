"use client"

import { useEffect, useState } from "react"

const ThemeToggle = () => {
    const [dark, setDark] = useState(false)

    useEffect(() => {
        setDark(document.documentElement.classList.contains("dark"))
    }, [])

    const toggle = () => {
        const next = !dark
        setDark(next)
        document.documentElement.classList.toggle("dark", next)
        try { localStorage.setItem("sift-theme", next ? "dark" : "light") } catch { }
    }

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            title={dark ? "Light mode" : "Dark mode"}
            className="ml-2 text-muted hover:text-ink rounded-full border border-line w-8 h-8 text-sm transition-colors"
        >
            {dark ? "☀" : "☾"}
        </button>
    )
}

export default ThemeToggle
