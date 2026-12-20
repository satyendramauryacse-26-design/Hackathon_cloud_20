"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, GitCompare, Loader2, Plus } from "lucide-react";
import { formatCompactInr, formatHour, formatInr, formatPercent } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

export function CompareClient() {
  const searchParams = useSearchParams();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [idA, setIdA] = useState<string>("");
  const [idB, setIdB] = useState<string>("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/scenarios", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || "Failed");
        const list = (data.scenarios || []) as SavedScenario[];
        if (!active) return;
        setScenarios(list);
        const paramA = searchParams.get("a");
        const paramB = searchParams.get("b");
        setIdA(
          paramA && list.some((s) => s.id === paramA)
            ? paramA
            : list[0]?.id ?? ""
        );
        setIdB(
          paramB && list.some((s) => s.id === paramB)
            ? paramB
            : list[1]?.id ?? list[0]?.id ?? ""
        );
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load scenarios."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [searchParams]);

  const scenarioA = scenarios.find((s) => s.id === idA) ?? null;
  const scenarioB = scenarios.find((s) => s.id === idB) ?? null;

  const trafficOverlay = useMemo(() => {
    if (!scenarioA || !scenarioB) return [];
    return Array.from({ length: 24 }, (_, h) => ({
      hourLabel: formatHour(h),
      A: scenarioA.workload.hourlyRps[h],
      B: scenarioB.workload.hourlyRps[h],
    }));
  }, [scenarioA, scenarioB]);

  const costOverlay = useMemo(() => {
    if (!scenarioA || !scenarioB) return [];
    return scenarioA.estimate.costBreakdown.map((itemA, idx) => {
      const itemB = scenarioB.estimate.costBreakdown[idx];
      return {
        name: itemA.shortLabel,
        A: Math.round(itemA.totalInr),
        B: Math.round(itemB?.totalInr ?? 0),
        delta: Math.round((itemB?.totalInr ?? 0) - itemA.totalInr),
      };
    });
  }, [scenarioA, scenarioB]);

  if (loading) {
    return (
      <div className="cw-card p-12 flex items-center justify-center gap-2 text-sm text-[var(--cw-ink-muted)]">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--cw-teal)]" />
        <span>Loading scenarios for comparison…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[#ebc1b6] bg-[var(--cw-vermilion-soft)] px-4 py-3 flex items-center gap-2 text-sm text-[var(--cw-vermilion)]">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (scenarios.length < 2) {
    return (
      <div className="cw-card p-10 text-center space-y-3 max-w-xl mx-auto">
        <GitCompare className="w-8 h-8 text-[var(--cw-teal)] mx-auto" />
        <h1 className="font-display font-bold text-xl text-[var(--cw-ink)]">
          Save at least 2 scenarios to compare
        </h1>
        <p className="text-sm text-[var(--cw-ink-muted)]">
          You currently have {scenarios.length} saved scenario
          {scenarios.length === 1 ? "" : "s"}. Head to the Advisor and save two
          workloads (e.g., College ERP vs Food Delivery) to inspect deltas side
          by side.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--cw-teal)] text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          <span>Open Advisor</span>
        </Link>
      </div>
    );
  }

  const cheapestA = scenarioA?.estimate.costBreakdown.find(
    (c) => c.id === scenarioA.estimate.cheapestOptionId
  );
  const cheapestB = scenarioB?.estimate.costBreakdown.find(
    (c) => c.id === scenarioB.estimate.cheapestOptionId
  );

  return (
    <div className="space-y-6">
      <section className="cw-card cw-blueprint-grid p-5 sm:p-6 space-y-4">
        <div>
          <span className="text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-teal)]">
            Side-by-Side Scenario Diff
          </span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--cw-ink)] mt-0.5">
            Compare Any Two Saved Scenarios
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-mono-num uppercase tracking-wider text-[var(--cw-teal)] font-semibold">
              Scenario A (Teal)
            </span>
            <select
              value={idA}
              onChange={(e) => setIdA(e.target.value)}
              className="w-full rounded-lg border-2 border-[var(--cw-teal)] bg-white px-3 py-2.5 text-sm font-medium"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-mono-num uppercase tracking-wider text-[var(--cw-amber)] font-semibold">
              Scenario B (Amber)
            </span>
            <select
              value={idB}
              onChange={(e) => setIdB(e.target.value)}
              className="w-full rounded-lg border-2 border-[var(--cw-amber)] bg-white px-3 py-2.5 text-sm font-medium"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {scenarioA && scenarioB && (
        <>
          {/* Head-to-head Summary Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              {
                tag: "Scenario A",
                sc: scenarioA,
                cheapest: cheapestA,
                accent: "border-t-4 border-t-[var(--cw-teal)]",
              },
              {
                tag: "Scenario B",
                sc: scenarioB,
                cheapest: cheapestB,
                accent: "border-t-4 border-t-[var(--cw-amber)]",
              },
            ].map(({ tag, sc, cheapest, accent }) => (
              <div key={tag} className={`cw-card p-5 space-y-3 ${accent}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono-num uppercase tracking-wider text-[var(--cw-ink-soft)]">
                      {tag} · /scenario/{sc.id}
                    </span>
                    <h2 className="font-display font-bold text-lg text-[var(--cw-ink)]">
                      {sc.name}
                    </h2>
                  </div>
                  <Link
                    href={`/scenario/${sc.id}`}
                    className="text-xs text-[var(--cw-teal)] underline underline-offset-4 shrink-0"
                  >
                    Open
                  </Link>
                </div>

                <div className="flex flex-wrap gap-2 text-xs font-mono-num">
                  <span className="px-2 py-0.5 rounded bg-[var(--cw-ink)] text-white">
                    {sc.estimate.recommendation.serviceModel}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[var(--cw-surface-alt)] border border-[var(--cw-border)]">
                    {sc.estimate.recommendation.deploymentModel} Cloud
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                  <div className="rounded-lg bg-[#faf8f4] border border-[var(--cw-border)] p-2">
                    <span className="text-[10px] font-mono-num text-[var(--cw-ink-soft)] block">
                      Cheapest/mo
                    </span>
                    <strong className="font-mono-num text-sm">
                      {cheapest ? formatInr(cheapest.totalInr) : "—"}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-[#faf8f4] border border-[var(--cw-border)] p-2">
                    <span className="text-[10px] font-mono-num text-[var(--cw-ink-soft)] block">
                      Peak RPS
                    </span>
                    <strong className="font-mono-num text-sm">
                      {sc.estimate.trafficStats.peakRps}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-[#faf8f4] border border-[var(--cw-border)] p-2">
                    <span className="text-[10px] font-mono-num text-[var(--cw-ink-soft)] block">
                      Waste %
                    </span>
                    <strong className="font-mono-num text-sm">
                      {formatPercent(
                        sc.estimate.elasticityIaas.overProvisioningWastePct
                      )}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-[#faf8f4] border border-[var(--cw-border)] p-2">
                    <span className="text-[10px] font-mono-num text-[var(--cw-ink-soft)] block">
                      SLA Breaches
                    </span>
                    <strong
                      className={`font-mono-num text-sm ${
                        sc.estimate.elasticityIaas.breachCount > 0
                          ? "text-[var(--cw-vermilion)]"
                          : "text-[var(--cw-sage)]"
                      }`}
                    >
                      {sc.estimate.elasticityIaas.breachCount}h
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="cw-card p-5 space-y-3">
              <h2 className="font-display font-bold text-lg text-[var(--cw-ink)]">
                Overlaid 24-Hour Traffic Curves (req/s)
              </h2>
              <div className="h-[260px] rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trafficOverlay}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2dcd0" />
                    <XAxis
                      dataKey="hourLabel"
                      tick={{ fontSize: 10, fill: "#52616e" }}
                      interval={2}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#52616e" }} width={46} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #c5bba7",
                        fontSize: "12px",
                        fontFamily: "var(--font-ibm-plex-mono), monospace",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      type="monotone"
                      dataKey="A"
                      name={`A: ${scenarioA.name}`}
                      stroke="#0f5c6e"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="B"
                      name={`B: ${scenarioB.name}`}
                      stroke="#b87a14"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="cw-card p-5 space-y-3">
              <h2 className="font-display font-bold text-lg text-[var(--cw-ink)]">
                Monthly Total Cost Comparison (₹)
              </h2>
              <div className="h-[260px] rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={costOverlay}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#e2dcd0"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "#52616e" }}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCompactInr(Number(v))}
                      tick={{ fontSize: 11, fill: "#52616e" }}
                      width={64}
                    />
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        formatInr(value),
                        name,
                      ]}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #c5bba7",
                        fontSize: "12px",
                        fontFamily: "var(--font-ibm-plex-mono), monospace",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="A"
                      name={`A: ${scenarioA.name}`}
                      fill="#0f5c6e"
                      radius={[5, 5, 0, 0]}
                    />
                    <Bar
                      dataKey="B"
                      name={`B: ${scenarioB.name}`}
                      fill="#b87a14"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Exact Delta Table */}
          <section className="cw-card p-5 space-y-3">
            <h2 className="font-display font-bold text-lg text-[var(--cw-ink)]">
              Detailed Cost Delta Table (B − A)
            </h2>
            <div className="overflow-x-auto rounded-xl border border-[var(--cw-border)]">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--cw-surface-alt)] border-b border-[var(--cw-border)] text-[11px] font-mono-num uppercase text-[var(--cw-ink-muted)]">
                    <th className="py-2.5 px-3.5">Option</th>
                    <th className="py-2.5 px-3 text-right">Scenario A</th>
                    <th className="py-2.5 px-3 text-right">Scenario B</th>
                    <th className="py-2.5 px-3.5 text-right">Delta (B − A)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cw-border)] font-mono-num">
                  {costOverlay.map((row) => (
                    <tr key={row.name}>
                      <td className="py-2.5 px-3.5 font-sans font-medium text-[var(--cw-ink)]">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatInr(row.A)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatInr(row.B)}
                      </td>
                      <td
                        className={`py-2.5 px-3.5 text-right font-semibold ${
                          row.delta > 0
                            ? "text-[var(--cw-vermilion)]"
                            : row.delta < 0
                              ? "text-[var(--cw-sage)]"
                              : "text-[var(--cw-ink-soft)]"
                        }`}
                      >
                        {row.delta > 0 ? "+" : ""}
                        {formatInr(row.delta)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
