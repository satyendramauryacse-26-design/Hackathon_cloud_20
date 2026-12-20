import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { CompareClient } from "@/components/CompareClient";

export const dynamic = "force-dynamic";

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="cw-card p-12 flex items-center justify-center gap-2 text-sm text-[var(--cw-ink-muted)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--cw-teal)]" />
          <span>Loading compare workspace…</span>
        </div>
      }
    >
      <CompareClient />
    </Suspense>
  );
}
