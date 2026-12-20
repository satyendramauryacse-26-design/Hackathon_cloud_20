"use client";

import React, { useState } from "react";
import { Check, Copy, Loader2, Play, Terminal } from "lucide-react";
import { WORKLOAD_TEMPLATES } from "@/lib/templates";

const SAMPLE_PAYLOAD = JSON.stringify(
  {
    name: WORKLOAD_TEMPLATES[1].workload.name,
    users: WORKLOAD_TEMPLATES[1].workload.users,
    hourlyRps: WORKLOAD_TEMPLATES[1].workload.hourlyRps,
    storageGb: WORKLOAD_TEMPLATES[1].workload.storageGb,
    dataOutGb: WORKLOAD_TEMPLATES[1].workload.dataOutGb,
    needsOsControl: false,
    dataMustStayOnCampus: false,
    sharedWithPartnerInstitutions: false,
    preferredVmSize: "auto",
  },
  null,
  2
);

export function ApiPlayground() {
  const [payload, setPayload] = useState(SAMPLE_PAYLOAD);
  const [response, setResponse] = useState<string>("");
  const [status, setStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  async function runEstimate() {
    setLoading(true);
    setResponse("");
    setStatus(null);
    try {
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      setStatus(res.status);
      const data = await res.json();
      setResponse(JSON.stringify(data, null, 2));
    } catch (err) {
      setStatus(0);
      setResponse(
        err instanceof Error ? err.message : "Network error calling API."
      );
    } finally {
      setLoading(false);
    }
  }

  async function copyCurl() {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const cmd = `curl -X POST ${origin}/api/estimate -H "Content-Type: application/json" -d '${payload.replace(/\s+/g, " ")}'`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      setCopiedCurl(false);
    }
  }

  return (
    <section id="api" className="cw-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-widest text-[var(--cw-teal)]">
            <Terminal className="w-3.5 h-3.5" />
            <span>REST API Playground</span>
          </span>
          <h2 className="font-display font-bold text-xl text-[var(--cw-ink)] mt-0.5">
            Test POST /api/estimate Live
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyCurl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cw-border-strong)] bg-white text-xs font-medium hover:border-[var(--cw-teal)]"
          >
            {copiedCurl ? (
              <Check className="w-3.5 h-3.5 text-[var(--cw-sage)]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedCurl ? "Copied curl" : "Copy curl"}</span>
          </button>
          <button
            type="button"
            onClick={runEstimate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--cw-teal)] text-white text-xs font-medium hover:bg-[var(--cw-teal-dark)] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>Send Request</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="text-[11px] font-mono-num uppercase text-[var(--cw-ink-soft)]">
            Request Body (JSON)
          </span>
          <textarea
            rows={15}
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            className="w-full rounded-xl border border-[var(--cw-border-strong)] bg-[#14212b] text-[#e6edf2] p-3 font-mono-num text-[11px] leading-relaxed"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono-num">
            <span className="uppercase text-[var(--cw-ink-soft)]">
              Response (JSON)
            </span>
            {status !== null && (
              <span
                className={`px-1.5 py-0.5 rounded font-semibold ${
                  status >= 200 && status < 300
                    ? "bg-[var(--cw-sage-soft)] text-[var(--cw-sage)]"
                    : "bg-[var(--cw-vermilion-soft)] text-[var(--cw-vermilion)]"
                }`}
              >
                HTTP {status}
              </span>
            )}
          </div>
          <pre className="h-[294px] overflow-auto rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3 font-mono-num text-[11px] leading-relaxed text-[var(--cw-ink)]">
            {response || '// Click "Send Request" to inspect the live JSON breakdown'}
          </pre>
        </div>
      </div>
    </section>
  );
}
