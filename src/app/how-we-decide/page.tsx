import React from "react";
import { BookOpen, Cpu, IndianRupee, Sliders } from "lucide-react";
import {
  ABES_RATE_CARD,
  SYSTEM_PARAMETERS,
} from "@/config/cloudwise.config";
import { formatInr } from "@/lib/format";
import { DECISION_RULES } from "@/lib/rules";
import { ApiPlayground } from "@/components/ApiPlayground";

export default function HowWeDecidePage() {
  const serviceRules = DECISION_RULES.filter((r) => r.category === "service");
  const deploymentRules = DECISION_RULES.filter(
    (r) => r.category === "deployment"
  );

  return (
    <div className="space-y-6">
      <section className="cw-card cw-blueprint-grid p-5 sm:p-6 space-y-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-teal)]">
          <BookOpen className="w-3.5 h-3.5" />
          <span>Full Engine Transparency</span>
        </div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--cw-ink)]">
          How We Decide
        </h1>
        <p className="text-sm text-[var(--cw-ink-muted)] max-w-3xl">
          Every recommendation rule, system parameter, and ABES Cloud rate card
          constant is imported directly from{" "}
          <code className="font-mono-num text-xs bg-white px-1.5 py-0.5 rounded border border-[var(--cw-border)]">
            src/config/cloudwise.config.ts
          </code>{" "}
          and{" "}
          <code className="font-mono-num text-xs bg-white px-1.5 py-0.5 rounded border border-[var(--cw-border)]">
            src/lib/rules.ts
          </code>
          . Nothing is hidden or hard-coded separately in the UI.
        </p>
      </section>

      {/* Official Parameters + Formula */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="cw-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[var(--cw-teal)]" />
            <h2 className="font-display font-bold text-lg text-[var(--cw-ink)]">
              System Parameters (Single Config File)
            </h2>
          </div>
          <div className="rounded-xl border border-[var(--cw-border)] overflow-hidden">
            <table className="w-full text-sm border-collapse">
              <tbody className="divide-y divide-[var(--cw-border)]">
                <tr>
                  <td className="py-2.5 px-3.5 text-[var(--cw-ink-muted)]">
                    Target utilisation per instance
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num font-semibold">
                    {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3.5 text-[var(--cw-ink-muted)]">
                    Minimum instances (every hour)
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num font-semibold">
                    {SYSTEM_PARAMETERS.minInstances}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3.5 text-[var(--cw-ink-muted)]">
                    Scale-up delay
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num font-semibold">
                    {SYSTEM_PARAMETERS.scaleUpDelayHours} hour
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3.5 text-[var(--cw-ink-muted)]">
                    Billing month
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num font-semibold">
                    {SYSTEM_PARAMETERS.daysPerMonth} days (
                    {SYSTEM_PARAMETERS.hoursPerMonth} hrs)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3 text-xs font-mono-num text-[var(--cw-ink)]">
            instances(h) = max({SYSTEM_PARAMETERS.minInstances}, ⌈rps(h) ÷ (capacity ×{" "}
            {SYSTEM_PARAMETERS.targetUtilisation})⌉)
          </div>
        </section>

        <section className="cw-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[var(--cw-teal)]" />
            <h2 className="font-display font-bold text-lg text-[var(--cw-ink)]">
              ABES Cloud Rate Card (Fictional)
            </h2>
          </div>
          <div className="rounded-xl border border-[var(--cw-border)] overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--cw-surface-alt)] border-b border-[var(--cw-border)] font-mono-num uppercase text-[var(--cw-ink-muted)]">
                  <th className="py-2 px-3 text-left">Option</th>
                  <th className="py-2 px-3 text-left">Price</th>
                  <th className="py-2 px-3 text-right">Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cw-border)]">
                {Object.values(ABES_RATE_CARD.iaasVms).map((vm) => (
                  <tr key={vm.key}>
                    <td className="py-2 px-3 font-medium">
                      {vm.label} ({vm.vcpu} vCPU, {vm.ramGb} GB)
                    </td>
                    <td className="py-2 px-3 font-mono-num">
                      ₹{vm.hourlyRateInr}/hr
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num">
                      {vm.capacityRps} req/s
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-2 px-3 font-medium">Reserved IaaS</td>
                  <td className="py-2 px-3 font-mono-num">
                    {Math.round(ABES_RATE_CARD.reservedIaas.discountRate * 100)}% off ×{" "}
                    {ABES_RATE_CARD.reservedIaas.billedHoursPerMonth}h
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num">Same</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">PaaS app instance</td>
                  <td className="py-2 px-3 font-mono-num">
                    ₹{ABES_RATE_CARD.paas.hourlyRateInr}/hr
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num">
                    {ABES_RATE_CARD.paas.capacityRps} req/s
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">SaaS subscription</td>
                  <td className="py-2 px-3 font-mono-num">
                    ₹{ABES_RATE_CARD.saas.monthlyRatePerUserInr}/user-mo
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num">
                    Unlimited
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">On-premise server</td>
                  <td className="py-2 px-3 font-mono-num">
                    {formatInr(ABES_RATE_CARD.onPremise.upfrontCostInr)} /{" "}
                    {ABES_RATE_CARD.onPremise.amortizationMonths}m +{" "}
                    {formatInr(ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr)}
                    /m
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num">
                    {ABES_RATE_CARD.onPremise.capacityRps} req/s
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">Storage / Transfer Out</td>
                  <td className="py-2 px-3 font-mono-num">
                    ₹{ABES_RATE_CARD.storage.ratePerGbMonthInr}/GB-mo · ₹
                    {ABES_RATE_CARD.dataTransferOut.ratePerGbInr}/GB out
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Service Model Rules */}
      <section className="cw-card p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[var(--cw-teal)]" />
          <h2 className="font-display font-bold text-xl text-[var(--cw-ink)]">
            Service Model Rules (Evaluated S1 → S5, First Match Wins)
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {serviceRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded bg-[var(--cw-ink)] text-white">
                    {rule.id}
                  </span>
                  <h3 className="font-semibold text-sm text-[var(--cw-ink)]">
                    {rule.title}
                  </h3>
                  <span className="text-[11px] font-mono-num text-[var(--cw-ink-soft)]">
                    {rule.unitConcept}
                  </span>
                </div>
                <p className="font-mono-num text-xs text-[var(--cw-teal-dark)] bg-white inline-block px-2 py-1 rounded border border-[var(--cw-border)]">
                  IF {rule.condition}
                </p>
                <p className="text-xs text-[var(--cw-ink-muted)] leading-relaxed">
                  {rule.rationale}
                </p>
              </div>
              <span className="font-mono-num text-xs font-semibold px-3 py-1 rounded-lg bg-[var(--cw-teal-soft)] text-[var(--cw-teal-dark)] border border-[#b7d9e0] shrink-0 self-start">
                → {rule.outcome}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section className="cw-card p-5 sm:p-6 space-y-3">
        <h2 className="font-display font-bold text-xl text-[var(--cw-ink)]">
          Deployment Model Rules (Evaluated D1 → D4, First Match Wins)
        </h2>
        <div className="grid grid-cols-1 gap-3">
          {deploymentRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded bg-[var(--cw-teal)] text-white">
                    {rule.id}
                  </span>
                  <h3 className="font-semibold text-sm text-[var(--cw-ink)]">
                    {rule.title}
                  </h3>
                  <span className="text-[11px] font-mono-num text-[var(--cw-ink-soft)]">
                    {rule.unitConcept}
                  </span>
                </div>
                <p className="font-mono-num text-xs text-[#87580a] bg-white inline-block px-2 py-1 rounded border border-[var(--cw-border)]">
                  IF {rule.condition}
                </p>
                <p className="text-xs text-[var(--cw-ink-muted)] leading-relaxed">
                  {rule.rationale}
                </p>
              </div>
              <span className="font-mono-num text-xs font-semibold px-3 py-1 rounded-lg bg-[var(--cw-amber-soft)] text-[#87580a] border border-[#e8cfa0] shrink-0 self-start">
                → {rule.outcome}
              </span>
            </div>
          ))}
        </div>
      </section>

      <ApiPlayground />
    </div>
  );
}
