"use client"

import Link from "next/link"
import { useRef } from "react"

// A pill link that drifts toward the cursor while it is nearby, then springs back.
const RANGE = 48 // px of extra hover room around the button
const PULL = 0.35 // how far the button follows the cursor

export default function MagneticLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
    const zone = useRef<HTMLSpanElement>(null)
    const btn = useRef<HTMLAnchorElement>(null)
    const label = useRef<HTMLSpanElement>(null)

    const move = (e: React.PointerEvent) => {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
        const r = zone.current!.getBoundingClientRect()
        const dx = e.clientX - (r.left + r.width / 2)
        const dy = e.clientY - (r.top + r.height / 2)
        btn.current!.style.transition = "transform 0.12s ease-out"
        btn.current!.style.transform = `translate(${dx * PULL}px, ${dy * PULL}px) scale(1.04)`
        label.current!.style.transform = `translate(${dx * 0.12}px, ${dy * 0.12}px)`
    }
    const leave = () => {
        btn.current!.style.transition = "transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1)"
        btn.current!.style.transform = ""
        label.current!.style.transform = ""
    }

    return (
        <span ref={zone} onPointerMove={move} onPointerLeave={leave} className="inline-block" style={{ padding: RANGE, margin: -RANGE }}>
            <Link ref={btn} href={href} className={`inline-block will-change-transform ${className}`}>
                <span ref={label} className="inline-block transition-transform duration-150">{children}</span>
            </Link>
        </span>
    )
}
