"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles, Target } from "lucide-react";
import { formatCompactInr, formatInr } from "@/lib/format";
import type { MixedPlanAnalysis } from "@/lib/types";

interface MixedPlanSectionProps {
  mixedPlan: MixedPlanAnalysis;
}

export function MixedPlanSection({ mixedPlan }: MixedPlanSectionProps) {
  return (
    <section className="cw-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-amber)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>03 · Bonus — Mixed Plan Optimizer</span>
          </span>
          <h2 className="font-display font-bold text-xl text-[var(--cw-ink)] mt-0.5">
            Reserved Base + On-Demand Peak Burst ({mixedPlan.vmLabel})
          </h2>
          <p className="text-xs text-[var(--cw-ink-muted)] mt-1">
            Automatically evaluates every split{" "}
            <span className="font-mono-num">
              r = 0 … {mixedPlan.peakInstances}
            </span>{" "}
            reserved VMs (40% off × 720h) plus on-demand overflow for spike hours.
          </p>
        </div>

        <div className="rounded-xl border border-[#e7d4b3] bg-[var(--cw-amber-soft)]/70 px-4 py-2.5 flex items-center gap-3 shrink-0">
          <Target className="w-5 h-5 text-[var(--cw-amber)]" />
          <div>
            <p className="text-[10px] font-mono-num uppercase text-[#87580a]">
              Optimal Split Found
            </p>
            <p className="font-mono-num text-sm font-semibold text-[var(--cw-ink)]">
              {mixedPlan.optimalReservedInstances} Reserved +{" "}
              {Math.max(
                0,
                mixedPlan.peakInstances - mixedPlan.optimalReservedInstances
              )}{" "}
              Burst
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-lg border border-[var(--cw-border)] bg-[#faf8f4] p-3">
          <span className="text-[var(--cw-ink-soft)] font-mono-num uppercase text-[10px]">
            Optimal Mixed Compute
          </span>
          <p className="font-mono-num text-lg font-semibold text-[var(--cw-teal)] mt-0.5">
            {formatInr(mixedPlan.optimalComputeInr)}/mo
          </p>
        </div>
        <div className="rounded-lg border border-[var(--cw-border)] bg-[#faf8f4] p-3">
          <span className="text-[var(--cw-ink-soft)] font-mono-num uppercase text-[10px]">
            Saves vs Pure On-Demand
          </span>
          <p className="font-mono-num text-lg font-semibold text-[var(--cw-sage)] mt-0.5">
            {formatInr(mixedPlan.savingsVsOnDemandInr)}/mo
          </p>
        </div>
        <div className="rounded-lg border border-[var(--cw-border)] bg-[#faf8f4] p-3">
          <span className="text-[var(--cw-ink-soft)] font-mono-num uppercase text-[10px]">
            Saves vs Pure Reserved
          </span>
          <p className="font-mono-num text-lg font-semibold text-[var(--cw-sage)] mt-0.5">
            {formatInr(mixedPlan.savingsVsReservedInr)}/mo
          </p>
        </div>
      </div>

      <div className="h-[240px] w-full rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={mixedPlan.curve}
            margin={{ top: 10, right: 12, left: 0, bottom: 14 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2dcd0" vertical={false} />
            <XAxis
              dataKey="reservedInstances"
              tick={{ fill: "#52616e", fontSize: 11 }}
              label={{
                value: "Reserved Base Instances (r)",
                position: "insideBottom",
                offset: -8,
                fill: "#75828e",
                fontSize: 11,
              }}
            />
            <YAxis
              tickFormatter={(v) => formatCompactInr(Number(v))}
              tick={{ fill: "#52616e", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload;
                return (
                  <div className="rounded-lg border border-[var(--cw-border-strong)] bg-white p-2.5 text-xs font-mono-num shadow-md space-y-1">
                    <p className="font-semibold text-[var(--cw-ink)]">
                      {p.reservedInstances} reserved base VM
                      {p.reservedInstances === 1 ? "" : "s"}
                      {p.isOptimal ? " ★ OPTIMAL" : ""}
                    </p>
                    <p className="text-[var(--cw-amber)]">
                      Reserved (720h): {formatInr(p.reservedMonthlyCostInr)}
                    </p>
                    <p className="text-[var(--cw-teal)]">
                      Peak on-demand: {formatInr(p.onDemandOverflowMonthlyCostInr)}
                    </p>
                    <p className="border-t border-[var(--cw-border)] pt-1 font-semibold text-[var(--cw-ink)]">
                      Total: {formatInr(p.totalMonthlyComputeInr)}/mo
                    </p>
                  </div>
                );
              }}
            />
            <ReferenceLine
              x={mixedPlan.optimalReservedInstances}
              stroke="#0f5c6e"
              strokeDasharray="4 4"
            />
            <Bar dataKey="totalMonthlyComputeInr" radius={[5, 5, 0, 0]}>
              {mixedPlan.curve.map((entry) => (
                <Cell
                  key={entry.reservedInstances}
                  fill={entry.isOptimal ? "#0f5c6e" : "#cfc7b6"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
