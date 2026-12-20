import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="cw-card p-10 max-w-lg mx-auto text-center space-y-4 my-12">
      <span className="font-mono-num text-xs uppercase tracking-widest text-[var(--cw-vermilion)]">
        404 · Scenario Not Found
      </span>
      <h1 className="font-display font-bold text-2xl text-[var(--cw-ink)]">
        We couldn&apos;t locate that page or scenario.
      </h1>
      <p className="text-sm text-[var(--cw-ink-muted)]">
        The scenario link may have been deleted or typed incorrectly. Head back
        to the Advisor to model a new workload.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--cw-teal)] text-white text-sm font-medium hover:bg-[var(--cw-teal-dark)]"
      >
        <Compass className="w-4 h-4" />
        <span>Back to Advisor</span>
      </Link>
    </div>
  );
}
