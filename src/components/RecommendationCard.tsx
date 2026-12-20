"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Cloud,
  Layers,
  ShieldAlert,
} from "lucide-react";
import type { RecommendationResult } from "@/lib/types";

interface RecommendationCardProps {
  recommendation: RecommendationResult;
  cheapestLabel: string;
  cheapestMonthlyInr: string;
}

const SERVICE_ACCENT: Record<RecommendationResult["serviceModel"], string> = {
  IaaS: "bg-[var(--cw-teal)] text-white",
  PaaS: "bg-[var(--cw-ink)] text-white",
  SaaS: "bg-[var(--cw-sage)] text-white",
};

const DEPLOYMENT_ACCENT: Record<
  RecommendationResult["deploymentModel"],
  string
> = {
  Public: "bg-[var(--cw-teal-soft)] text-[var(--cw-teal-dark)] border-[#b7d9e0]",
  Private: "bg-[var(--cw-vermilion-soft)] text-[var(--cw-vermilion)] border-[#efc4b9]",
  Hybrid: "bg-[var(--cw-amber-soft)] text-[#87580a] border-[#e8cfa0]",
  Community: "bg-[var(--cw-sage-soft)] text-[var(--cw-sage)] border-[#b8dccb]",
};

export function RecommendationCard({
  recommendation,
  cheapestLabel,
  cheapestMonthlyInr,
}: RecommendationCardProps) {
  const [showTrace, setShowTrace] = useState(false);

  return (
    <section className="cw-card overflow-hidden">
      <div className="cw-blueprint-grid border-b border-[var(--cw-border)] px-5 py-5 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-ink-soft)]">
                Advisory Verdict
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full border border-[var(--cw-border-strong)] bg-white text-[var(--cw-ink-muted)] font-medium">
                {recommendation.confidence} confidence
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg font-display font-bold text-xl tracking-tight shadow-sm ${SERVICE_ACCENT[recommendation.serviceModel]}`}
              >
                <Layers className="w-5 h-5" />
                {recommendation.serviceModel}
              </span>
              <span className="text-[var(--cw-ink-soft)] font-mono-num text-sm">
                on
              </span>
              <span
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg font-display font-bold text-xl tracking-tight border ${DEPLOYMENT_ACCENT[recommendation.deploymentModel]}`}
              >
                <Cloud className="w-5 h-5" />
                {recommendation.deploymentModel} Cloud
              </span>
            </div>
          </div>

          <div className="cw-card-subtle px-4 py-3 flex flex-col items-start lg:items-end shrink-0">
            <span className="text-[10px] font-mono-num uppercase tracking-wider text-[var(--cw-ink-soft)]">
              Lowest Monthly Total
            </span>
            <span className="font-mono-num text-2xl font-semibold text-[var(--cw-ink)]">
              {cheapestMonthlyInr}
            </span>
            <span className="text-xs text-[var(--cw-teal)] font-medium">
              {cheapestLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-4 space-y-1.5">
            <p className="text-[11px] font-mono-num uppercase tracking-wider text-[var(--cw-teal)] font-medium">
              Why {recommendation.serviceModel}?
            </p>
            <p className="text-sm text-[var(--cw-ink)] leading-relaxed">
              {recommendation.serviceReason}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-4 space-y-1.5">
            <p className="text-[11px] font-mono-num uppercase tracking-wider text-[var(--cw-amber)] font-medium">
              Why {recommendation.deploymentModel} Cloud?
            </p>
            <p className="text-sm text-[var(--cw-ink)] leading-relaxed">
              {recommendation.deploymentReason}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {recommendation.conceptsUsed.map((concept) => (
              <span
                key={concept}
                className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-[var(--cw-surface-alt)] border border-[var(--cw-border)] text-[var(--cw-ink-muted)]"
              >
                {concept}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowTrace((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--cw-teal)] hover:text-[var(--cw-teal-dark)]"
            >
              {showTrace ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
              <span>{showTrace ? "Hide rule trace" : "Inspect rule trace"}</span>
            </button>
            <Link
              href="/how-we-decide"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--cw-ink-muted)] hover:text-[var(--cw-ink)] underline underline-offset-4"
            >
              <span>All rules</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {recommendation.tradeOffs.length > 0 && (
          <div className="rounded-lg border border-[#e7d4b3] bg-[var(--cw-amber-soft)]/50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#69460a]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[var(--cw-amber)]" />
            <div>
              <span className="font-semibold">Key trade-off: </span>
              {recommendation.tradeOffs.join(" ")}
            </div>
          </div>
        )}

        {showTrace && (
          <div className="rounded-xl border border-[var(--cw-border)] bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-[var(--cw-surface-alt)] border-b border-[var(--cw-border)] text-xs font-mono-num uppercase tracking-wider text-[var(--cw-ink-muted)]">
              Live Rule Evaluation Trace (Priority Order)
            </div>
            <div className="divide-y divide-[var(--cw-border)]">
              {recommendation.firedRules.map((rule) => (
                <div
                  key={rule.ruleId}
                  className={`px-4 py-2.5 flex items-start gap-3 text-xs ${
                    rule.matched ? "bg-[var(--cw-teal-soft)]/45" : "opacity-75"
                  }`}
                >
                  {rule.matched ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--cw-teal)] shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--cw-border-strong)] shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-semibold text-[var(--cw-ink)]">
                        {rule.ruleId}
                      </span>
                      <span className="font-medium text-[var(--cw-ink)]">
                        {rule.title}
                      </span>
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-white border border-[var(--cw-border)]">
                        → {rule.outcome}
                      </span>
                      {rule.matched && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cw-teal)]">
                          Matched
                        </span>
                      )}
                    </div>
                    <p className="text-[var(--cw-ink-muted)] mt-0.5">
                      {rule.explanation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
