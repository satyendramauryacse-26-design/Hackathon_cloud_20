"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, BookOpen, GitCompare, Compass, Terminal } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Advisor", icon: Compass },
  { href: "/scenarios", label: "Saved", icon: Bookmark },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/how-we-decide", label: "How We Decide", icon: BookOpen },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--cw-border)] bg-[#f6f3ec]/90 backdrop-blur-md no-print">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-9 h-9 rounded-lg bg-[var(--cw-teal)] text-white flex items-center justify-center shadow-sm group-hover:bg-[var(--cw-teal-dark)] transition-colors">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-5 h-5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
              <path d="M8 14h2l1.5-3 1.5 5 1.5-2H16" strokeWidth="1.7" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-[17px] tracking-tight text-[var(--cw-ink)]">
                CloudWise
              </span>
              <span className="hidden sm:inline-flex text-[10px] font-mono-num uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--cw-teal-soft)] text-[var(--cw-teal-dark)] border border-[#b9d9e0]">
                Problem 2
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-[var(--cw-ink-soft)]">
              ABES Cloud Rate Card Advisor
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--cw-ink)] text-white"
                    : "text-[var(--cw-ink-muted)] hover:bg-[var(--cw-surface-alt)] hover:text-[var(--cw-ink)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <Link
            href="/how-we-decide#api"
            className="hidden md:flex items-center gap-1.5 ml-2 px-3 py-2 rounded-lg text-xs font-mono-num border border-[var(--cw-border-strong)] text-[var(--cw-ink-muted)] hover:border-[var(--cw-teal)] hover:text-[var(--cw-teal)] transition-colors whitespace-nowrap"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>POST /api/estimate</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
