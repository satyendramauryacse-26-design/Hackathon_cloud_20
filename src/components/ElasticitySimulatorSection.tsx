"use client";

import React, { useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, Gauge, PiggyBank, TrendingUp } from "lucide-react";
import { formatHour, formatInr, formatPercent } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

interface ElasticitySimulatorSectionProps {
  estimate: EstimateResponse;
}

export function ElasticitySimulatorSection({
  estimate,
}: ElasticitySimulatorSectionProps) {
  const [engine, setEngine] = useState<"iaas" | "paas">("iaas");
  const sim =
    engine === "iaas" ? estimate.elasticityIaas : estimate.elasticityPaas;

  const breachPoints = sim.hourly.filter((h) => h.isSlaBreach);

  return (
    <section className="cw-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-teal)]">
            02 · Elasticity Simulator
          </span>
          <h2 className="font-display font-bold text-xl text-[var(--cw-ink)] mt-0.5">
            24-Hour Auto-Scaling vs Fixed Peak Provisioning
          </h2>
          <p className="text-xs text-[var(--cw-ink-muted)] mt-1">
            Formula:{" "}
            <span className="font-mono-num bg-[var(--cw-surface-alt)] px-1.5 py-0.5 rounded border border-[var(--cw-border)]">
              max({estimate.parameters.minInstances}, ⌈rps ÷ ({sim.instanceCapacityRps} ×{" "}
              {Math.round(estimate.parameters.targetUtilisation * 100)}%)⌉)
            </span>{" "}
            · Scale-up delay:{" "}
            <span className="font-mono-num font-medium">
              {estimate.parameters.scaleUpDelayHours} hr
            </span>
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-alt)] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setEngine("iaas")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              engine === "iaas"
                ? "bg-white text-[var(--cw-ink)] shadow-sm"
                : "text-[var(--cw-ink-muted)] hover:text-[var(--cw-ink)]"
            }`}
          >
            IaaS ({estimate.selectedVmKey.toUpperCase()})
          </button>
          <button
            type="button"
            onClick={() => setEngine("paas")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              engine === "paas"
                ? "bg-white text-[var(--cw-ink)] shadow-sm"
                : "text-[var(--cw-ink-muted)] hover:text-[var(--cw-ink)]"
            }`}
          >
            PaaS (₹6/hr)
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono-num uppercase text-[var(--cw-ink-soft)]">
            <Gauge className="w-3.5 h-3.5 text-[var(--cw-amber)]" />
            <span>Over-Prov. Waste</span>
          </div>
          <p className="font-mono-num text-2xl font-semibold text-[var(--cw-ink)] mt-1">
            {formatPercent(sim.overProvisioningWastePct)}
          </p>
          <p className="text-[11px] text-[var(--cw-ink-muted)] mt-0.5">
            {sim.totalDailyFixedInstanceHours - sim.totalDailyRequiredInstanceHours}{" "}
            idle inst-hr/day avoided
          </p>
        </div>

        <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-sage-soft)]/50 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono-num uppercase text-[var(--cw-sage)]">
            <PiggyBank className="w-3.5 h-3.5" />
            <span>Saved by Scaling</span>
          </div>
          <p className="font-mono-num text-2xl font-semibold text-[var(--cw-ink)] mt-1">
            {formatInr(sim.moneySavedByScalingInr)}
          </p>
          <p className="text-[11px] text-[var(--cw-ink-muted)] mt-0.5">
            vs {formatInr(sim.monthlyFixedComputeInr)}/mo fixed peak (
            {formatPercent(sim.moneySavedByScalingPct)})
          </p>
        </div>

        <div
          className={`rounded-xl border p-3.5 ${
            sim.breachCount > 0
              ? "border-[#ebc1b6] bg-[var(--cw-vermilion-soft)]/70"
              : "border-[#b8dccb] bg-[var(--cw-sage-soft)]/50"
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-[11px] font-mono-num uppercase ${
              sim.breachCount > 0
                ? "text-[var(--cw-vermilion)]"
                : "text-[var(--cw-sage)]"
            }`}
          >
            {sim.breachCount > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>SLA Breach Hours</span>
          </div>
          <p className="font-mono-num text-2xl font-semibold text-[var(--cw-ink)] mt-1">
            {sim.breachCount} hr{sim.breachCount === 1 ? "" : "s"}
          </p>
          <p className="text-[11px] text-[var(--cw-ink-muted)] mt-0.5 truncate">
            {sim.breachCount > 0
              ? `${sim.criticalBreachHours.length} hard (>100% cap)`
              : "Zero lag breaches"}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono-num uppercase text-[var(--cw-ink-soft)]">
            <TrendingUp className="w-3.5 h-3.5 text-[var(--cw-teal)]" />
            <span>Peak / Avg Ratio</span>
          </div>
          <p className="font-mono-num text-2xl font-semibold text-[var(--cw-ink)] mt-1">
            {sim.burstinessRatio.toFixed(2)}×
          </p>
          <p className="text-[11px] text-[var(--cw-ink-muted)] mt-0.5">
            Peak {sim.peakInstances} inst @{" "}
            {formatHour(estimate.trafficStats.peakHour)}
          </p>
        </div>
      </div>

      {/* Elasticity Step Chart */}
      <div className="h-[300px] w-full rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={sim.hourly}
            margin={{ top: 14, right: 18, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2dcd0" />
            <XAxis
              dataKey="hourLabel"
              tick={{ fill: "#52616e", fontSize: 10 }}
              interval={1}
              axisLine={{ stroke: "#c5bba7" }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: "#52616e", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              label={{
                value: "Instances",
                angle: -90,
                position: "insideLeft",
                fill: "#75828e",
                fontSize: 11,
              }}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="rounded-lg border border-[var(--cw-border-strong)] bg-white p-3 shadow-md text-xs font-mono-num space-y-1">
                    <p className="font-semibold text-[var(--cw-ink)] border-b border-[var(--cw-border)] pb-1">
                      {d.hourLabel} · {d.rps} req/s
                    </p>
                    <p className="text-[var(--cw-teal)]">
                      Required instances: <strong>{d.requiredInstances}</strong>
                    </p>
                    <p className="text-[#87580a]">
                      Serving (after delay): <strong>{d.servingInstances}</strong>
                    </p>
                    <p className="text-[var(--cw-ink-soft)]">
                      Fixed peak: <strong>{d.fixedPeakInstances}</strong> (waste:{" "}
                      {d.overProvisionedInstances})
                    </p>
                    {d.isSlaBreach && (
                      <p className="text-[var(--cw-vermilion)] font-semibold pt-1 border-t border-[var(--cw-border)]">
                        SLA BREACH: −{d.breachGapInstances} inst (
                        {d.breachSeverity === "critical"
                          ? "Hard >100% cap"
                          : "Target >70% util"}
                        )
                      </p>
                    )}
                  </div>
                );
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Area
              type="stepAfter"
              dataKey="fixedPeakInstances"
              name="Fixed Peak Provisioning"
              fill="#e7dfd1"
              fillOpacity={0.55}
              stroke="#75828e"
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <Line
              type="stepAfter"
              dataKey="requiredInstances"
              name="Required Instances (Elastic)"
              stroke="#0f5c6e"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="stepAfter"
              dataKey="servingInstances"
              name="Serving Instances (w/ Delay)"
              stroke="#b87a14"
              strokeWidth={2}
              dot={false}
            />
            {breachPoints.map((pt) => (
              <ReferenceDot
                key={pt.hour}
                x={pt.hourLabel}
                y={pt.requiredInstances}
                r={5}
                fill="#c84b31"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Itemized SLA Breach Hours Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono-num uppercase tracking-wider text-[var(--cw-ink-muted)]">
            SLA Breach Log (Red Dots on Chart)
          </h3>
          {sim.breachCount > 0 && (
            <span className="text-[11px] font-mono-num text-[var(--cw-vermilion)]">
              Mitigate via pre-warming, higher min instances, or Reserved base
            </span>
          )}
        </div>

        {sim.breachCount === 0 ? (
          <div className="rounded-xl border border-[#b8dccb] bg-[var(--cw-sage-soft)]/50 px-4 py-3 text-xs text-[var(--cw-sage)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              No SLA breaches occurred under the{" "}
              <strong>{estimate.parameters.scaleUpDelayHours}-hour</strong>{" "}
              scale-up delay. Demand rises gently enough for capacity to keep
              pace.
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#ebc1b6]">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[var(--cw-vermilion-soft)] text-[var(--cw-vermilion)] font-mono-num uppercase tracking-wider">
                  <th className="py-2 px-3">Hour</th>
                  <th className="py-2 px-3 text-right">Demand (req/s)</th>
                  <th className="py-2 px-3 text-right">Required</th>
                  <th className="py-2 px-3 text-right">Serving</th>
                  <th className="py-2 px-3 text-right">Gap</th>
                  <th className="py-2 px-3 text-right">Over Target Cap</th>
                  <th className="py-2 px-3">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0d8d1] font-mono-num bg-white">
                {breachPoints.map((pt) => (
                  <tr key={pt.hour}>
                    <td className="py-2 px-3 font-semibold text-[var(--cw-ink)]">
                      {pt.hourLabel}
                    </td>
                    <td className="py-2 px-3 text-right">{pt.rps}</td>
                    <td className="py-2 px-3 text-right">
                      {pt.requiredInstances}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {pt.servingInstances}
                    </td>
                    <td className="py-2 px-3 text-right text-[var(--cw-vermilion)] font-semibold">
                      −{pt.breachGapInstances}
                    </td>
                    <td className="py-2 px-3 text-right">
                      +{pt.unservedRpsAtTarget} req/s
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          pt.breachSeverity === "critical"
                            ? "bg-[var(--cw-vermilion)] text-white"
                            : "bg-[var(--cw-amber-soft)] text-[#87580a] border border-[#e8cfa0]"
                        }`}
                      >
                        {pt.breachSeverity === "critical"
                          ? "Hard >100%"
                          : "Target >70%"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
