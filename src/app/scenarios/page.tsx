"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  Database,
  GitCompare,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { formatInr } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

export default function ScenariosPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [backend, setBackend] = useState<string>("postgres");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadScenarios() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scenarios", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Failed to load");
      }
      setScenarios(data.scenarios || []);
      setBackend(data.backend || "postgres");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load saved scenarios."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadScenarios();
  }, []);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  async function copyShareLink(id: string) {
    const url = `${window.location.origin}/scenario/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Delete failed");
      }
      setScenarios((prev) => prev.filter((s) => s.id !== id));
      setSelected((prev) => prev.filter((x) => x !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="cw-card cw-blueprint-grid p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[var(--cw-border-strong)] text-[var(--cw-ink-muted)]">
              <Database className="w-3 h-3 text-[var(--cw-teal)]" />
              <span>
                {backend === "postgres"
                  ? "PostgreSQL Cloud DB"
                  : backend === "local-dev"
                    ? "Local Dev Store (set DATABASE_URL in prod)"
                    : "DB Unconfigured"}
              </span>
            </span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--cw-ink)]">
            Saved Scenarios
          </h1>
          <p className="text-sm text-[var(--cw-ink-muted)]">
            Every saved scenario gets a permanent shareable URL{" "}
            <code className="font-mono-num text-xs bg-white px-1.5 py-0.5 rounded border border-[var(--cw-border)]">
              /scenario/&#123;id&#125;
            </code>
            . Select any two to compare side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {selected.length === 2 && (
            <button
              type="button"
              onClick={() =>
                router.push(`/compare?a=${selected[0]}&b=${selected[1]}`)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--cw-ink)] text-white text-sm font-medium hover:bg-[var(--cw-teal-dark)]"
            >
              <GitCompare className="w-4 h-4" />
              <span>Compare Selected (2)</span>
            </button>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--cw-teal)] text-white text-sm font-medium hover:bg-[var(--cw-teal-dark)]"
          >
            <Plus className="w-4 h-4" />
            <span>New Scenario</span>
          </Link>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-[#ebc1b6] bg-[var(--cw-vermilion-soft)] px-4 py-3 flex items-center gap-2 text-sm text-[var(--cw-vermilion)]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="cw-card p-12 flex items-center justify-center gap-2 text-sm text-[var(--cw-ink-muted)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--cw-teal)]" />
          <span>Loading saved scenarios…</span>
        </div>
      ) : scenarios.length === 0 ? (
        <div className="cw-card p-12 text-center space-y-3">
          <p className="font-display font-semibold text-lg text-[var(--cw-ink)]">
            No saved scenarios yet
          </p>
          <p className="text-sm text-[var(--cw-ink-muted)]">
            Build a workload in the Advisor and click &ldquo;Save &amp;
            Share&rdquo; to persist it in the database.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--cw-teal)] text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Open Advisor</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scenarios.map((sc) => {
            const isSelected = selected.includes(sc.id);
            const cheapest =
              sc.estimate.costBreakdown.find(
                (c) => c.id === sc.estimate.cheapestOptionId
              ) ?? sc.estimate.costBreakdown[0];
            return (
              <div
                key={sc.id}
                className={`cw-card p-5 flex flex-col justify-between gap-4 transition-all ${
                  isSelected
                    ? "ring-2 ring-[var(--cw-teal)] border-[var(--cw-teal)]"
                    : "hover:border-[var(--cw-border-strong)]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/scenario/${sc.id}`}
                        className="font-display font-bold text-base text-[var(--cw-ink)] hover:text-[var(--cw-teal)] inline-flex items-center gap-1"
                      >
                        <span className="truncate">{sc.name}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                      <p className="font-mono-num text-[11px] text-[var(--cw-ink-soft)] mt-0.5">
                        /scenario/{sc.id}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-[var(--cw-ink-muted)] cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(sc.id)}
                        className="h-3.5 w-3.5 accent-[#0f5c6e]"
                      />
                      <span>Compare</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num">
                    <span className="px-2 py-0.5 rounded bg-[var(--cw-teal-soft)] text-[var(--cw-teal-dark)] font-medium">
                      {sc.estimate.recommendation.serviceModel}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[var(--cw-surface-alt)] text-[var(--cw-ink-muted)] border border-[var(--cw-border)]">
                      {sc.estimate.recommendation.deploymentModel}
                    </span>
                    {sc.estimate.elasticityIaas.breachCount > 0 && (
                      <span className="px-2 py-0.5 rounded bg-[var(--cw-vermilion-soft)] text-[var(--cw-vermilion)]">
                        {sc.estimate.elasticityIaas.breachCount}h breach
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                    <div className="rounded-lg bg-[#faf8f4] border border-[var(--cw-border)] p-2">
                      <span className="text-[10px] font-mono-num uppercase text-[var(--cw-ink-soft)] block">
                        Cheapest / mo
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--cw-ink)]">
                        {formatInr(cheapest.totalInr)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#faf8f4] border border-[var(--cw-border)] p-2">
                      <span className="text-[10px] font-mono-num uppercase text-[var(--cw-ink-soft)] block">
                        Peak / Users
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--cw-ink)]">
                        {sc.estimate.trafficStats.peakRps}r/s ·{" "}
                        {sc.workload.users.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--cw-border)] text-xs">
                  <span className="text-[11px] text-[var(--cw-ink-soft)]">
                    {new Date(sc.createdAt).toLocaleDateString("en-IN")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyShareLink(sc.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cw-border)] hover:border-[var(--cw-teal)] text-[var(--cw-ink-muted)]"
                    >
                      {copiedId === sc.id ? (
                        <Check className="w-3 h-3 text-[var(--cw-sage)]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === sc.id ? "Copied" : "Link"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(sc.id)}
                      disabled={deletingId === sc.id}
                      className="p-1.5 rounded-md border border-[var(--cw-border)] text-[var(--cw-ink-soft)] hover:text-[var(--cw-vermilion)] hover:border-[var(--cw-vermilion)] disabled:opacity-50"
                      aria-label={`Delete ${sc.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
