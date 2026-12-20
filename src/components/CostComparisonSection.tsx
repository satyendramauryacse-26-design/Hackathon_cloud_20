"use client";

import React, { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calculator, ChevronDown, ChevronUp, Crown, Sparkles } from "lucide-react";
import { formatCompactInr, formatInr } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

interface CostComparisonSectionProps {
  estimate: EstimateResponse;
}

export function CostComparisonSection({
  estimate,
}: CostComparisonSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showVmMatrix, setShowVmMatrix] = useState(false);

  const chartData = estimate.costBreakdown.map((item) => ({
    name: item.shortLabel,
    Compute: Math.round(item.computeInr),
    Storage: Math.round(item.storageInr),
    Transfer: Math.round(item.transferInr),
    total: Math.round(item.totalInr),
  }));

  return (
    <section className="cw-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-teal)]">
            01 · Cloud Economics Ledger
          </span>
          <h2 className="font-display font-bold text-xl text-[var(--cw-ink)] mt-0.5">
            Monthly Cost Comparison (30-Day Month)
          </h2>
          <p className="text-xs text-[var(--cw-ink-muted)] mt-1">
            Compute, storage (₹2/GB-mo), and data transfer out (₹5/GB) shown
            separately. {estimate.selectedVmReason}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowVmMatrix((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-alt)] text-xs font-medium text-[var(--cw-ink)] hover:border-[var(--cw-teal)] transition-colors self-start sm:self-auto"
        >
          <Calculator className="w-3.5 h-3.5 text-[var(--cw-teal)]" />
          <span>{showVmMatrix ? "Hide VM matrix" : "Compare Small / Med / Large"}</span>
        </button>
      </div>

      {/* Stacked Breakdown Bar Chart */}
      <div className="h-[270px] w-full rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2dcd0" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: "#52616e", fontSize: 11 }}
              axisLine={{ stroke: "#c5bba7" }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCompactInr(Number(v))}
              tick={{ fill: "#52616e", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={66}
            />
            <Tooltip
              formatter={(value: number, name: string) => [
                formatInr(value),
                name,
              ]}
              contentStyle={{
                backgroundColor: "#ffffff",
                border: "1px solid #c5bba7",
                borderRadius: "10px",
                fontSize: "12px",
                fontFamily: "var(--font-ibm-plex-mono), monospace",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar
              dataKey="Compute"
              stackId="cost"
              fill="#0f5c6e"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="Storage"
              stackId="cost"
              fill="#b87a14"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="Transfer"
              stackId="cost"
              fill="#c84b31"
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Detailed Ledger Table with Expandable Formula Receipts */}
      <div className="overflow-x-auto rounded-xl border border-[var(--cw-border)]">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[var(--cw-surface-alt)] border-b border-[var(--cw-border)] text-[11px] font-mono-num uppercase tracking-wider text-[var(--cw-ink-muted)]">
              <th className="py-2.5 px-3.5">Option</th>
              <th className="py-2.5 px-3 hidden md:table-cell">Sizing</th>
              <th className="py-2.5 px-3 text-right">Compute</th>
              <th className="py-2.5 px-3 text-right">Storage</th>
              <th className="py-2.5 px-3 text-right">Transfer</th>
              <th className="py-2.5 px-3.5 text-right">Total / mo</th>
              <th className="py-2.5 px-2 text-center w-10">Math</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--cw-border)]">
            {estimate.costBreakdown.map((item) => {
              const isOpen = expandedId === item.id;
              return (
                <React.Fragment key={item.id}>
                  <tr
                    className={`transition-colors ${
                      item.isCheapest
                        ? "bg-[var(--cw-sage-soft)]/45"
                        : "hover:bg-[#faf8f4]"
                    }`}
                  >
                    <td className="py-3 px-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-[var(--cw-ink)]">
                          {item.shortLabel}
                        </span>
                        {item.isCheapest && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-[var(--cw-sage)] text-white">
                            <Crown className="w-2.5 h-2.5" />
                            Cheapest
                          </span>
                        )}
                        {item.id === "iaas-mixed" && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-[var(--cw-amber-soft)] text-[#87580a] border border-[#e8cfa0]">
                            <Sparkles className="w-2.5 h-2.5" />
                            Bonus
                          </span>
                        )}
                        {item.isRecommendedMatch && (
                          <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[var(--cw-teal-soft)] text-[var(--cw-teal-dark)]">
                            Rec. Model
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--cw-ink-soft)] md:hidden mt-0.5">
                        {item.instancesSummary}
                      </p>
                    </td>
                    <td className="py-3 px-3 hidden md:table-cell text-xs text-[var(--cw-ink-muted)]">
                      {item.instancesSummary}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs text-[var(--cw-ink)]">
                      {formatInr(item.computeInr)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs text-[var(--cw-ink-muted)]">
                      {formatInr(item.storageInr)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs text-[var(--cw-ink-muted)]">
                      {formatInr(item.transferInr)}
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono-num font-semibold text-[var(--cw-ink)]">
                      {formatInr(item.totalInr)}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isOpen ? null : item.id)
                        }
                        className="p-1 rounded hover:bg-[var(--cw-surface-alt)] text-[var(--cw-teal)]"
                        aria-label={`Show formula for ${item.shortLabel}`}
                      >
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-[#faf8f4]">
                      <td colSpan={7} className="px-4 py-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[var(--cw-ink-muted)]">
                          <div>
                            <span className="font-semibold text-[var(--cw-teal)]">
                              Formula receipt:{" "}
                            </span>
                            <span>{item.formulaNote}</span>
                          </div>
                          <div>
                            + {estimate.workload.storageGb} GB × ₹2 +{" "}
                            {estimate.workload.dataOutGb} GB × ₹5 ={" "}
                            <span className="font-semibold text-[var(--cw-ink)]">
                              {formatInr(item.totalInr)}/mo
                            </span>
                          </div>
                        </div>
                        {item.upfrontCapexInr !== undefined && (
                          <p className="mt-1.5 text-[11px] text-[var(--cw-ink-soft)]">
                            Note: Requires{" "}
                            <span className="font-mono-num font-medium text-[var(--cw-ink)]">
                              {formatInr(item.upfrontCapexInr)}
                            </span>{" "}
                            upfront CapEx, amortized over 36 months, plus monthly
                            power &amp; upkeep cash OpEx.
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Optional IaaS VM Size Comparison Matrix */}
      {showVmMatrix && (
        <div className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-4 space-y-2.5">
          <p className="text-xs font-mono-num uppercase tracking-wider text-[var(--cw-ink-muted)]">
            IaaS VM Size Sensitivity (Small vs Medium vs Large)
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--cw-border)] text-[var(--cw-ink-soft)] font-mono-num">
                  <th className="py-1.5 pr-3">VM Size</th>
                  <th className="py-1.5 px-2">Rate</th>
                  <th className="py-1.5 px-2">Cap</th>
                  <th className="py-1.5 px-2 text-right">Peak VMs</th>
                  <th className="py-1.5 px-2 text-right">On-Demand</th>
                  <th className="py-1.5 px-2 text-right">Reserved</th>
                  <th className="py-1.5 px-2 text-right">Mixed Opt.</th>
                  <th className="py-1.5 pl-2 text-right">Breaches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cw-border)]/70 font-mono-num">
                {estimate.allIaasSizesComparison.map((row) => (
                  <tr
                    key={row.vmKey}
                    className={
                      row.vmKey === estimate.selectedVmKey
                        ? "bg-[var(--cw-teal-soft)]/50 font-medium"
                        : ""
                    }
                  >
                    <td className="py-2 pr-3 font-sans">
                      {row.label}
                      {row.vmKey === estimate.selectedVmKey && (
                        <span className="ml-1.5 text-[10px] font-mono-num text-[var(--cw-teal)]">
                          (Active)
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2">₹{row.hourlyRateInr}/h</td>
                    <td className="py-2 px-2">{row.capacityRps} rps</td>
                    <td className="py-2 px-2 text-right">{row.peakInstances}</td>
                    <td className="py-2 px-2 text-right">
                      {formatInr(row.onDemandComputeInr)}
                    </td>
                    <td className="py-2 px-2 text-right">
                      {formatInr(row.reservedComputeInr)}
                    </td>
                    <td className="py-2 px-2 text-right text-[var(--cw-teal-dark)]">
                      {formatInr(row.mixedOptimalComputeInr)} (r=
                      {row.mixedOptimalReserved})
                    </td>
                    <td
                      className={`py-2 pl-2 text-right ${
                        row.slaBreachCount > 0
                          ? "text-[var(--cw-vermilion)]"
                          : "text-[var(--cw-sage)]"
                      }`}
                    >
                      {row.slaBreachCount}h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
