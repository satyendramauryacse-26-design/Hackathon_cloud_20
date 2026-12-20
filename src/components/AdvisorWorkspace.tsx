"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Copy,
  FileDown,
  FlaskConical,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { SYSTEM_PARAMETERS } from "@/config/cloudwise.config";
import { estimateWorkload } from "@/lib/calculator";
import { formatInr } from "@/lib/format";
import { exportScenarioPdf } from "@/lib/pdf-export";
import { DEFAULT_WORKLOAD, WORKLOAD_TEMPLATES } from "@/lib/templates";
import type { VmSelectionMode, WorkloadInput } from "@/lib/types";
import { BreakEvenSection } from "@/components/BreakEvenSection";
import { CostComparisonSection } from "@/components/CostComparisonSection";
import { ElasticitySimulatorSection } from "@/components/ElasticitySimulatorSection";
import { MixedPlanSection } from "@/components/MixedPlanSection";
import { RecommendationCard } from "@/components/RecommendationCard";
import { TrafficCurveEditor } from "@/components/TrafficCurveEditor";

interface AdvisorWorkspaceProps {
  initialWorkload?: WorkloadInput;
}

export function AdvisorWorkspace({ initialWorkload }: AdvisorWorkspaceProps) {
  const [workload, setWorkload] = useState<WorkloadInput>(
    initialWorkload ?? DEFAULT_WORKLOAD
  );
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(
    initialWorkload ? null : WORKLOAD_TEMPLATES[1].id
  );
  const [showSandbox, setShowSandbox] = useState(false);

  // AI Natural Language parser state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState<{
    text: string;
    source: string;
    isError?: boolean;
  } | null>(null);

  // Save scenario state
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<{
    id: string;
    shareUrl: string;
    backend?: string;
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Live instant estimation on every keystroke/drag using the exact same engine as POST /api/estimate
  const estimate = useMemo(() => estimateWorkload(workload), [workload]);
  const cheapest =
    estimate.costBreakdown.find((c) => c.id === estimate.cheapestOptionId) ??
    estimate.costBreakdown[0];

  function applyTemplate(templateId: string) {
    const tpl = WORKLOAD_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setWorkload({
      ...tpl.workload,
      hourlyRps: [...tpl.workload.hourlyRps],
      overrides: workload.overrides,
    });
    setActiveTemplateId(templateId);
    setSavedBanner(null);
    setSaveError(null);
  }

  function updateField<K extends keyof WorkloadInput>(
    key: K,
    value: WorkloadInput[K]
  ) {
    setWorkload((prev) => ({ ...prev, [key]: value }));
    setActiveTemplateId(null);
  }

  function resetOverrides() {
    setWorkload((prev) => ({ ...prev, overrides: undefined }));
  }

  async function handleAiParse(e: React.FormEvent) {
    e.preventDefault();
    if (aiPrompt.trim().length < 10) {
      setAiMessage({
        text: "Describe your workload in at least 10 characters (e.g., users, spikes, storage, on-campus rules).",
        source: "validation",
        isError: true,
      });
      return;
    }
    setAiLoading(true);
    setAiMessage(null);
    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Failed to parse");
      }
      setWorkload({
        ...data.workload,
        overrides: workload.overrides,
      });
      setActiveTemplateId(null);
      setAiMessage({
        text: data.explanation,
        source: data.source,
      });
    } catch (err) {
      setAiMessage({
        text:
          err instanceof Error
            ? err.message
            : "Could not parse description right now.",
        source: "error",
        isError: true,
      });
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveScenario() {
    setSaving(true);
    setSaveError(null);
    setSavedBanner(null);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workload.name,
          workload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.details?.[0]?.message ||
            data?.message ||
            data?.error ||
            "Could not save scenario"
        );
      }
      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${data.shareUrl}`
          : data.shareUrl;
      setSavedBanner({
        id: data.id,
        shareUrl: fullUrl,
        backend: data.scenario?.storageBackend,
      });
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to save scenario."
      );
    } finally {
      setSaving(false);
    }
  }

  async function copyShareUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Compact Blueprint Hero + AI Natural Language Quick-Fill */}
      <section className="cw-card cw-blueprint-grid p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
              <span className="px-2 py-0.5 rounded bg-[var(--cw-ink)] text-white">
                UNITS 1–3
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-[var(--cw-border-strong)] text-[var(--cw-ink-muted)]">
                Official: util {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}% · min{" "}
                {SYSTEM_PARAMETERS.minInstances} · delay{" "}
                {SYSTEM_PARAMETERS.scaleUpDelayHours}h
              </span>
              {estimate.parameters.isModifiedFromOfficial && (
                <span className="px-2 py-0.5 rounded bg-[var(--cw-vermilion-soft)] border border-[#ebc1b6] text-[var(--cw-vermilion)] font-semibold">
                  WHAT-IF SANDBOX ACTIVE
                </span>
              )}
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-[var(--cw-ink)]">
              Decide how your startup runs on the cloud.
            </h1>
            <p className="text-sm text-[var(--cw-ink-muted)]">
              Paint your 24-hour traffic curve, compare IaaS, Reserved, Mixed,
              PaaS, SaaS &amp; On-Premise on the fictional ABES Cloud rate card,
              and inspect every SLA breach hour.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveScenario}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--cw-teal)] text-white text-sm font-medium hover:bg-[var(--cw-teal-dark)] disabled:opacity-60 transition-colors shadow-sm"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              <span>{saving ? "Saving…" : "Save & Share"}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportScenarioPdf(estimate, savedBanner?.shareUrl)
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[var(--cw-border-strong)] text-[var(--cw-ink)] text-sm font-medium hover:border-[var(--cw-teal)] hover:text-[var(--cw-teal)] transition-colors"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Save confirmation or error banner */}
        {savedBanner && (
          <div className="mt-4 rounded-xl border border-[#b8dccb] bg-[var(--cw-sage-soft)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold text-[var(--cw-sage)]">
                Scenario saved! Shareable URL ready
                {savedBanner.backend === "local-dev"
                  ? " (local dev store — connect Neon/Supabase for cloud DB)"
                  : " (PostgreSQL cloud database)"}
              </p>
              <p className="font-mono-num text-[var(--cw-ink)] truncate">
                {savedBanner.shareUrl}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => copyShareUrl(savedBanner.shareUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#9cc9b5] text-[var(--cw-ink)] font-medium hover:bg-[#f6fbf8]"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[var(--cw-sage)]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy URL"}</span>
              </button>
              <Link
                href={`/scenario/${savedBanner.id}`}
                className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-[var(--cw-sage)] text-white font-medium hover:opacity-90"
              >
                Open Page
              </Link>
            </div>
          </div>
        )}

        {saveError && (
          <div className="mt-4 rounded-xl border border-[#ebc1b6] bg-[var(--cw-vermilion-soft)] px-4 py-2.5 flex items-center gap-2 text-xs text-[var(--cw-vermilion)]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {/* AI Plain-English Workload Bar (Optional AI Bonus) */}
        <form
          onSubmit={handleAiParse}
          className="mt-4 pt-4 border-t border-[var(--cw-border)] flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Wand2 className="w-4 h-4 text-[var(--cw-teal)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder='AI Bonus: Describe in plain English, e.g. "Exam portal for 1,200 students, spikes at 9 AM & 2 PM, 400 GB PDFs, grades stay on campus"'
              className="w-full rounded-lg border border-[var(--cw-border-strong)] bg-white pl-9 pr-3 py-2 text-xs sm:text-sm text-[var(--cw-ink)] placeholder:text-[var(--cw-ink-soft)]"
            />
          </div>
          <button
            type="submit"
            disabled={aiLoading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--cw-ink)] text-white text-xs sm:text-sm font-medium hover:bg-[var(--cw-teal-dark)] disabled:opacity-60 transition-colors shrink-0"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[#f3ca7a]" />
            )}
            <span>Auto-fill Form</span>
          </button>
        </form>
        {aiMessage && (
          <p
            className={`mt-2 text-[11px] flex items-center gap-1.5 ${
              aiMessage.isError
                ? "text-[var(--cw-vermilion)]"
                : "text-[var(--cw-teal-dark)]"
            }`}
          >
            <span className="font-mono-num uppercase px-1.5 py-0.5 rounded bg-white border border-[var(--cw-border)] text-[10px]">
              {aiMessage.source}
            </span>
            <span>{aiMessage.text}</span>
          </p>
        )}
      </section>

      {/* Main Split Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-[430px_1fr] gap-6 items-start">
        {/* LEFT COLUMN: Workload Form + Interactive Traffic Canvas + Viva Sandbox */}
        <aside className="cw-card p-5 space-y-5 xl:sticky xl:top-20">
          {/* Quick Templates */}
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cw-ink-soft)]">
              Startup Templates
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WORKLOAD_TEMPLATES.map((tpl) => {
                const active = activeTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? "bg-[var(--cw-teal)] text-white border-[var(--cw-teal)]"
                        : "bg-[#faf8f4] text-[var(--cw-ink-muted)] border-[var(--cw-border)] hover:border-[var(--cw-teal)] hover:text-[var(--cw-ink)]"
                    }`}
                    title={tpl.tagline}
                  >
                    {tpl.name}
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-[var(--cw-border)]" />

          {/* Core Workload Fields */}
          <div className="space-y-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cw-ink-soft)]">
                Scenario Name
              </span>
              <input
                type="text"
                maxLength={80}
                value={workload.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="w-full rounded-lg border border-[var(--cw-border-strong)] bg-[#faf8f4] px-3 py-2 text-sm text-[var(--cw-ink)] font-medium"
              />
            </label>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-ink-soft)] block">
                  Users
                </span>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={workload.users}
                  onChange={(e) =>
                    updateField(
                      "users",
                      Math.max(1, Number(e.target.value) || 1)
                    )
                  }
                  className="w-full rounded-lg border border-[var(--cw-border-strong)] bg-[#faf8f4] px-2.5 py-2 text-sm font-mono-num"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-ink-soft)] block">
                  Storage GB
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={workload.storageGb}
                  onChange={(e) =>
                    updateField(
                      "storageGb",
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                  className="w-full rounded-lg border border-[var(--cw-border-strong)] bg-[#faf8f4] px-2.5 py-2 text-sm font-mono-num"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-ink-soft)] block">
                  Data-out GB
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={workload.dataOutGb}
                  onChange={(e) =>
                    updateField(
                      "dataOutGb",
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                  className="w-full rounded-lg border border-[var(--cw-border-strong)] bg-[#faf8f4] px-2.5 py-2 text-sm font-mono-num"
                />
              </label>
            </div>

            {/* IaaS VM Selector */}
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cw-ink-soft)] block">
                IaaS VM Size
              </span>
              <div className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-alt)] p-0.5">
                {(
                  [
                    { key: "auto", label: "Auto" },
                    { key: "small", label: "Small" },
                    { key: "medium", label: "Med" },
                    { key: "large", label: "Large" },
                  ] as Array<{ key: VmSelectionMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => updateField("preferredVmSize", opt.key)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      (workload.preferredVmSize ?? "auto") === opt.key
                        ? "bg-white text-[var(--cw-ink)] shadow-sm"
                        : "text-[var(--cw-ink-muted)] hover:text-[var(--cw-ink)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Constraint Toggles */}
            <div className="space-y-2 pt-1">
              <label className="flex items-start gap-3 rounded-lg border border-[var(--cw-border)] bg-[#faf8f4] p-2.5 cursor-pointer hover:border-[var(--cw-teal)] transition-colors">
                <input
                  type="checkbox"
                  checked={workload.needsOsControl}
                  onChange={(e) =>
                    updateField("needsOsControl", e.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 accent-[#0f5c6e]"
                />
                <span className="text-xs">
                  <strong className="text-[var(--cw-ink)] block">
                    OS-level control required
                  </strong>
                  <span className="text-[var(--cw-ink-muted)]">
                    Root SSH, custom kernel, Docker daemons → selects IaaS
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 rounded-lg border border-[var(--cw-border)] bg-[#faf8f4] p-2.5 cursor-pointer hover:border-[var(--cw-teal)] transition-colors">
                <input
                  type="checkbox"
                  checked={workload.dataMustStayOnCampus}
                  onChange={(e) =>
                    updateField("dataMustStayOnCampus", e.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 accent-[#0f5c6e]"
                />
                <span className="text-xs">
                  <strong className="text-[var(--cw-ink)] block">
                    Data must stay on campus
                  </strong>
                  <span className="text-[var(--cw-ink-muted)]">
                    Compliance / residency rule → Private or Hybrid cloud
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 rounded-lg border border-[var(--cw-border)] bg-[#faf8f4] p-2.5 cursor-pointer hover:border-[var(--cw-teal)] transition-colors">
                <input
                  type="checkbox"
                  checked={Boolean(workload.sharedWithPartnerInstitutions)}
                  onChange={(e) =>
                    updateField(
                      "sharedWithPartnerInstitutions",
                      e.target.checked
                    )
                  }
                  className="mt-0.5 h-4 w-4 accent-[#0f5c6e]"
                />
                <span className="text-xs">
                  <strong className="text-[var(--cw-ink)] block">
                    Shared with partner colleges
                  </strong>
                  <span className="text-[var(--cw-ink-muted)]">
                    Inter-college consortium → Community cloud
                  </span>
                </span>
              </label>
            </div>
          </div>

          <hr className="border-[var(--cw-border)]" />

          {/* Interactive Drag-to-Paint Traffic Curve */}
          <TrafficCurveEditor
            values={workload.hourlyRps}
            onChange={(next) => updateField("hourlyRps", next)}
          />

          <hr className="border-[var(--cw-border)]" />

          {/* Collapsible Viva What-If Parameter Sandbox */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowSandbox((s) => !s)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--cw-border)] bg-[var(--cw-surface-alt)] text-xs font-medium text-[var(--cw-ink)] hover:border-[var(--cw-teal)] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <FlaskConical className="w-3.5 h-3.5 text-[var(--cw-amber)]" />
                <span>What-If Parameter Sandbox (Viva Mode)</span>
              </span>
              <span className="font-mono-num text-[10px] text-[var(--cw-ink-soft)]">
                {showSandbox ? "HIDE" : "TUNE"}
              </span>
            </button>

            {showSandbox && (
              <div className="rounded-xl border border-[#e7d4b3] bg-[var(--cw-amber-soft)]/40 p-3.5 space-y-3 text-xs">
                <p className="text-[11px] text-[#69460a]">
                  Test sensitivity without altering{" "}
                  <code className="font-mono-num">cloudwise.config.ts</code>.
                </p>

                <label className="block space-y-1">
                  <div className="flex justify-between font-mono-num">
                    <span>Target utilisation</span>
                    <strong>
                      {Math.round(estimate.parameters.targetUtilisation * 100)}%
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={0.95}
                    step={0.05}
                    value={estimate.parameters.targetUtilisation}
                    onChange={(e) =>
                      setWorkload((prev) => ({
                        ...prev,
                        overrides: {
                          ...prev.overrides,
                          targetUtilisation: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full cw-slider"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between font-mono-num">
                    <span>Scale-up delay (hours)</span>
                    <strong>{estimate.parameters.scaleUpDelayHours}h</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={1}
                    value={estimate.parameters.scaleUpDelayHours}
                    onChange={(e) =>
                      setWorkload((prev) => ({
                        ...prev,
                        overrides: {
                          ...prev.overrides,
                          scaleUpDelayHours: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full cw-slider"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between font-mono-num">
                    <span>Minimum instances</span>
                    <strong>{estimate.parameters.minInstances}</strong>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={1}
                    value={estimate.parameters.minInstances}
                    onChange={(e) =>
                      setWorkload((prev) => ({
                        ...prev,
                        overrides: {
                          ...prev.overrides,
                          minInstances: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full cw-slider"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between font-mono-num">
                    <span>Traffic surge multiplier</span>
                    <strong>
                      {estimate.parameters.trafficMultiplier.toFixed(2)}×
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.25}
                    value={estimate.parameters.trafficMultiplier}
                    onChange={(e) =>
                      setWorkload((prev) => ({
                        ...prev,
                        overrides: {
                          ...prev.overrides,
                          trafficMultiplier: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full cw-slider"
                  />
                </label>

                {estimate.parameters.isModifiedFromOfficial && (
                  <button
                    type="button"
                    onClick={resetOverrides}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[var(--cw-border-strong)] font-medium hover:border-[var(--cw-teal)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset to official ABES defaults</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: Live Advisory Results */}
        <div className="space-y-6 min-w-0">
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
      </div>
    </div>
  );
}
