"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  FileDown,
  GitCompare,
  Pencil,
} from "lucide-react";
import { formatInr } from "@/lib/format";
import { exportScenarioPdf } from "@/lib/pdf-export";
import type { SavedScenario } from "@/lib/types";
import { BreakEvenSection } from "@/components/BreakEvenSection";
import { CostComparisonSection } from "@/components/CostComparisonSection";
import { ElasticitySimulatorSection } from "@/components/ElasticitySimulatorSection";
import { MixedPlanSection } from "@/components/MixedPlanSection";
import { RecommendationCard } from "@/components/RecommendationCard";

interface ScenarioDetailClientProps {
  scenario: SavedScenario;
}

export function ScenarioDetailClient({ scenario }: ScenarioDetailClientProps) {
  const [copied, setCopied] = useState(false);
  const { estimate, workload } = scenario;
  const cheapest =
    estimate.costBreakdown.find((c) => c.id === estimate.cheapestOptionId) ??
    estimate.costBreakdown[0];

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="cw-card cw-blueprint-grid p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
              <Link
                href="/scenarios"
                className="inline-flex items-center gap-1 text-[var(--cw-teal)] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Saved Scenarios</span>
              </Link>
              <span className="text-[var(--cw-ink-soft)]">/</span>
              <span className="px-2 py-0.5 rounded bg-white border border-[var(--cw-border-strong)] text-[var(--cw-ink-muted)]">
                ID: {scenario.id}
              </span>
              {scenario.storageBackend === "local-dev" && (
                <span className="px-2 py-0.5 rounded bg-[var(--cw-amber-soft)] text-[#87580a] border border-[#e8cfa0]">
                  local dev store
                </span>
              )}
            </div>

            <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--cw-ink)]">
              {scenario.name}
            </h1>
            <p className="text-xs text-[var(--cw-ink-muted)] font-mono-num">
              {workload.users.toLocaleString("en-IN")} users ·{" "}
              {workload.storageGb} GB storage · {workload.dataOutGb} GB egress ·
              OS control: {workload.needsOsControl ? "Yes" : "No"} · On-campus:{" "}
              {workload.dataMustStayOnCampus ? "Yes" : "No"} · Saved{" "}
              {new Date(scenario.createdAt).toLocaleString("en-IN")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={copyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[var(--cw-border-strong)] text-xs font-medium hover:border-[var(--cw-teal)]"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[var(--cw-sage)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? "Copied Link" : "Copy Share URL"}</span>
            </button>
            <Link
              href={`/compare?a=${scenario.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[var(--cw-border-strong)] text-xs font-medium hover:border-[var(--cw-teal)]"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Compare</span>
            </Link>
            <Link
              href={`/?clone=${scenario.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[var(--cw-border-strong)] text-xs font-medium hover:border-[var(--cw-teal)]"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Clone &amp; Edit</span>
            </Link>
            <button
              type="button"
              onClick={() =>
                exportScenarioPdf(
                  estimate,
                  typeof window !== "undefined"
                    ? window.location.href
                    : undefined
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--cw-teal)] text-white text-xs font-medium hover:bg-[var(--cw-teal-dark)]"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      </section>

      <RecommendationCard
        recommendation={estimate.recommendation}
        cheapestLabel={cheapest.label}
        cheapestMonthlyInr={formatInr(cheapest.totalInr)}
      />
      <CostComparisonSection estimate={estimate} />
      <ElasticitySimulatorSection estimate={estimate} />
      <MixedPlanSection mixedPlan={estimate.mixedPlan} />
      <BreakEvenSection breakEven={estimate.breakEven} />
    </div>
  );
}
