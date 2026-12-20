import Link from "next/link";
import { SYSTEM_PARAMETERS } from "@/config/cloudwise.config";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-[var(--cw-border)] bg-[#efeae0]/70 no-print">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--cw-ink-muted)]">
        <div className="space-y-1">
          <p className="font-medium text-[var(--cw-ink)]">
            CloudWise · ABES Cloud Hackathon 2026 (25VA302) · Problem 2
          </p>
          <p>
            All costs are simulated from the fictional ABES Cloud rate card —
            nothing is actually billed. Official params:{" "}
            <span className="font-mono-num">
              util={Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%, min=
              {SYSTEM_PARAMETERS.minInstances}, delay=
              {SYSTEM_PARAMETERS.scaleUpDelayHours}h
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono-num">
          <Link
            href="/how-we-decide"
            className="hover:text-[var(--cw-teal)] underline underline-offset-4"
          >
            Rules &amp; Rate Card
          </Link>
          <a
            href="/health"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--cw-teal)] underline underline-offset-4"
          >
            GET /health
          </a>
        </div>
      </div>
    </footer>
  );
}
