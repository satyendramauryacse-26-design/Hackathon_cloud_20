"use client";

import React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarClock, Sparkles } from "lucide-react";
import { formatCompactInr, formatInr } from "@/lib/format";
import type { BreakEvenAnalysis } from "@/lib/types";

interface BreakEvenSectionProps {
  breakEven: BreakEvenAnalysis;
}

export function BreakEvenSection({ breakEven }: BreakEvenSectionProps) {
  return (
    <section className="cw-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-amber)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>04 · Bonus — Break-Even Horizon</span>
          </span>
          <h2 className="font-display font-bold text-xl text-[var(--cw-ink)] mt-0.5">
            On-Premise vs Cloud Cumulative Cost (0–{breakEven.horizonMonths} Months)
          </h2>
          <p className="text-xs text-[var(--cw-ink-muted)] mt-1">
            {breakEven.summary}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-alt)] px-4 py-2.5 flex items-center gap-3 shrink-0">
          <CalendarClock className="w-5 h-5 text-[var(--cw-teal)]" />
          <div>
            <p className="text-[10px] font-mono-num uppercase text-[var(--cw-ink-soft)]">
              Crossover vs Best Cloud
            </p>
            <p className="font-mono-num text-sm font-semibold text-[var(--cw-ink)]">
              {breakEven.breakEvenMonthVsBestCloud
                ? `Month ${breakEven.breakEvenMonthVsBestCloud}`
                : `> ${breakEven.horizonMonths} months`}
            </p>
          </div>
        </div>
      </div>

      {/* Quick crossover pills */}
      <div className="flex flex-wrap gap-2 text-xs font-mono-num">
        {[
          {
            label: "vs On-Demand IaaS",
            month: breakEven.breakEvenMonthVsOnDemand,
          },
          {
            label: "vs Reserved IaaS",
            month: breakEven.breakEvenMonthVsReserved,
          },
          { label: "vs Mixed IaaS", month: breakEven.breakEvenMonthVsMixed },
          { label: "vs PaaS", month: breakEven.breakEvenMonthVsPaas },
        ].map((item) => (
          <span
            key={item.label}
            className="px-2.5 py-1 rounded-lg border border-[var(--cw-border)] bg-[#faf8f4] text-[var(--cw-ink-muted)]"
          >
            {item.label}:{" "}
            <strong className="text-[var(--cw-ink)]">
              {item.month ? `Mo ${item.month}` : `> ${breakEven.horizonMonths}m`}
            </strong>
          </span>
        ))}
      </div>

      <div className="h-[290px] w-full rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={breakEven.points}
            margin={{ top: 10, right: 16, left: 6, bottom: 12 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2dcd0" />
            <XAxis
              dataKey="month"
              tick={{ fill: "#52616e", fontSize: 11 }}
              tickFormatter={(m) => `M${m}`}
              interval={5}
            />
            <YAxis
              tickFormatter={(v) => formatCompactInr(Number(v))}
              tick={{ fill: "#52616e", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={66}
            />
            <Tooltip
              labelFormatter={(m) => `Month ${m}`}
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
            {breakEven.breakEvenMonthVsBestCloud && (
              <ReferenceLine
                x={breakEven.breakEvenMonthVsBestCloud}
                stroke="#c84b31"
                strokeDasharray="4 4"
                label={{
                  value: `Break-even M${breakEven.breakEvenMonthVsBestCloud}`,
                  position: "insideTopRight",
                  fill: "#c84b31",
                  fontSize: 11,
                }}
              />
            )}
            <Line
              type="monotone"
              dataKey="onPremiseCumulativeInr"
              name="On-Premise (Upfront + Power)"
              stroke="#14212b"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="iaasOnDemandCumulativeInr"
              name="On-Demand IaaS"
              stroke="#c84b31"
              strokeWidth={1.8}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="iaasMixedCumulativeInr"
              name="Mixed IaaS"
              stroke="#0f5c6e"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="paasCumulativeInr"
              name="PaaS"
              stroke="#b87a14"
              strokeWidth={1.8}
              strokeDasharray="5 3"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
