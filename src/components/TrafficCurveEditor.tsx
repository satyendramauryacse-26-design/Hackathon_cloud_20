"use client";

import React, { useMemo, useRef, useState } from "react";
import { ClipboardPaste, Grid3X3, RotateCcw, SlidersHorizontal } from "lucide-react";
import { formatHour } from "@/lib/format";

interface TrafficCurveEditorProps {
  values: number[];
  onChange: (next: number[]) => void;
}

const PRESET_SHAPES: Array<{ label: string; factor: number[] }> = [
  {
    label: "Twin Peak",
    factor: [
      0.14, 0.08, 0.05, 0.04, 0.05, 0.1, 0.22, 0.4, 0.68, 0.85, 0.62, 0.52,
      0.72, 0.88, 0.58, 0.46, 0.52, 0.68, 0.92, 1.0, 0.84, 0.6, 0.36, 0.2,
    ],
  },
  {
    label: "Sharp Spike",
    factor: [
      0.06, 0.04, 0.03, 0.03, 0.04, 0.05, 0.08, 0.14, 0.22, 0.28, 0.26, 0.24,
      0.26, 0.32, 0.42, 0.6, 0.85, 1.0, 0.72, 0.34, 0.18, 0.12, 0.08, 0.06,
    ],
  },
  {
    label: "9-to-6 Work",
    factor: [
      0.04, 0.03, 0.02, 0.02, 0.03, 0.06, 0.14, 0.32, 0.72, 0.95, 1.0, 0.92,
      0.64, 0.88, 0.96, 0.92, 0.82, 0.58, 0.3, 0.16, 0.1, 0.07, 0.05, 0.04,
    ],
  },
  {
    label: "Flat 24×7",
    factor: Array(24).fill(0.85),
  },
];

export function TrafficCurveEditor({
  values,
  onChange,
}: TrafficCurveEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [showTable, setShowTable] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [hoverHour, setHoverHour] = useState<number | null>(null);

  const maxDisplay = useMemo(() => {
    const peak = Math.max(...values, 100);
    return Math.ceil(peak / 50) * 50 * 1.15;
  }, [values]);

  const peak = Math.max(...values, 0);
  const avg = values.reduce((a, b) => a + b, 0) / 24;

  function updateFromPointer(clientX: number, clientY: number) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
    const hour = Math.floor((relX / rect.width) * 24);
    const relY = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const rawVal = relY * maxDisplay;
    const snapped = Math.max(0, Math.round(rawVal / 5) * 5);

    const next = [...values];
    next[hour] = snapped;
    setHoverHour(hour);
    onChange(next);
  }

  function applyShape(factors: number[]) {
    const targetPeak = Math.max(peak, 200);
    onChange(factors.map((f) => Math.max(0, Math.round((f * targetPeak) / 5) * 5)));
  }

  function scaleCurve(factor: number) {
    onChange(
      values.map((v) => Math.max(0, Math.min(50000, Math.round(v * factor))))
    );
  }

  function handlePasteApply() {
    const nums = pasteText
      .split(/[\s,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);
    if (nums.length !== 24 || nums.some((n) => !Number.isFinite(n) || n < 0)) {
      setPasteError(
        `Expected exactly 24 non-negative numbers (got ${nums.length}).`
      );
      return;
    }
    setPasteError(null);
    onChange(nums.map((n) => Math.min(50000, Math.round(n))));
    setShowPaste(false);
    setPasteText("");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cw-ink-soft)]">
            24-Hour Traffic Curve (req/s)
          </span>
          <p className="text-[11px] text-[var(--cw-ink-muted)]">
            Click &amp; drag bars to paint demand · Peak{" "}
            <span className="font-mono-num font-medium text-[var(--cw-ink)]">
              {peak}
            </span>{" "}
            req/s · Avg{" "}
            <span className="font-mono-num font-medium text-[var(--cw-ink)]">
              {avg.toFixed(0)}
            </span>{" "}
            req/s
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_SHAPES.map((shape) => (
            <button
              key={shape.label}
              type="button"
              onClick={() => applyShape(shape.factor)}
              className="px-2 py-1 text-[11px] font-medium rounded-md border border-[var(--cw-border)] bg-[var(--cw-surface)] text-[var(--cw-ink-muted)] hover:border-[var(--cw-teal)] hover:text-[var(--cw-teal)] transition-colors"
            >
              {shape.label}
            </button>
          ))}
        </div>
      </div>

      {/* Drag-to-paint architectural bar canvas */}
      <div className="rounded-xl border border-[var(--cw-border)] bg-[#faf8f4] p-3 select-none">
        <div className="flex items-center justify-between mb-2 text-[11px] font-mono-num text-[var(--cw-ink-soft)]">
          <span>
            {hoverHour !== null
              ? `${formatHour(hoverHour)} → ${values[hoverHour]} req/s`
              : `Scale max: ${Math.round(maxDisplay)} req/s`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scaleCurve(0.8)}
              className="px-1.5 py-0.5 rounded border border-[var(--cw-border)] bg-white hover:border-[var(--cw-teal)]"
              title="Reduce all hours by 20%"
            >
              −20%
            </button>
            <button
              type="button"
              onClick={() => scaleCurve(1.25)}
              className="px-1.5 py-0.5 rounded border border-[var(--cw-border)] bg-white hover:border-[var(--cw-teal)]"
              title="Boost all hours by 25%"
            >
              +25%
            </button>
            <button
              type="button"
              onClick={() => scaleCurve(2)}
              className="px-1.5 py-0.5 rounded border border-[var(--cw-border)] bg-white hover:border-[var(--cw-vermilion)] hover:text-[var(--cw-vermilion)]"
              title="Double traffic across all 24 hours"
            >
              2×
            </button>
          </div>
        </div>

        <div
          ref={containerRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) {
              updateFromPointer(e.clientX, e.clientY);
            } else {
              const rect = e.currentTarget.getBoundingClientRect();
              const hour = Math.max(
                0,
                Math.min(23, Math.floor(((e.clientX - rect.left) / rect.width) * 24))
              );
              setHoverHour(hour);
            }
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerLeave={() => {
            if (!draggingRef.current) setHoverHour(null);
          }}
          className="relative h-36 flex items-end gap-[3px] cursor-crosshair touch-none cw-blueprint-grid rounded-lg px-1 pt-2 pb-1 border border-[var(--cw-border)]/70"
        >
          {values.map((val, h) => {
            const pct = Math.max(2, Math.min(100, (val / maxDisplay) * 100));
            const isPeak = val === peak && peak > 0;
            const isHover = hoverHour === h;
            return (
              <div
                key={h}
                className="flex-1 h-full flex flex-col justify-end group"
              >
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-t-[3px] transition-all duration-75 ${
                    isPeak
                      ? "bg-[var(--cw-vermilion)]"
                      : isHover
                        ? "bg-[var(--cw-teal-dark)]"
                        : "bg-[var(--cw-teal)]/85"
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div className="flex justify-between mt-1.5 px-1 text-[10px] font-mono-num text-[var(--cw-ink-soft)]">
          <span>00h</span>
          <span>04h</span>
          <span>08h</span>
          <span>12h</span>
          <span>16h</span>
          <span>20h</span>
          <span>23h</span>
        </div>
      </div>

      {/* Action bar for exact editing / CSV paste */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--cw-border)] bg-white text-[var(--cw-ink-muted)] hover:border-[var(--cw-teal)] hover:text-[var(--cw-teal)] transition-colors"
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          <span>{showTable ? "Hide exact values" : "Edit exact 24 values"}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowPaste((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--cw-border)] bg-white text-[var(--cw-ink-muted)] hover:border-[var(--cw-teal)] hover:text-[var(--cw-teal)] transition-colors"
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
          <span>Paste CSV</span>
        </button>
        <button
          type="button"
          onClick={() => applyShape(PRESET_SHAPES[0].factor)}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[var(--cw-ink-soft)] hover:text-[var(--cw-ink)]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset shape</span>
        </button>
        <span className="ml-auto hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--cw-ink-soft)]">
          <SlidersHorizontal className="w-3 h-3" />
          <span>Red bar = peak hour</span>
        </span>
      </div>

      {showPaste && (
        <div className="rounded-lg border border-[var(--cw-border)] bg-white p-3 space-y-2">
          <label className="text-xs font-medium text-[var(--cw-ink)] block">
            Paste 24 comma- or space-separated req/s values (00:00 → 23:00)
          </label>
          <textarea
            rows={2}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="20, 15, 10, 8, 8, 12, 25, 60, 120, 180, ..."
            className="w-full rounded-md border border-[var(--cw-border)] px-2.5 py-1.5 text-xs font-mono-num bg-[#faf8f4]"
          />
          {pasteError && (
            <p className="text-xs text-[var(--cw-vermilion)]">{pasteError}</p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePasteApply}
              className="px-3 py-1 rounded-md bg-[var(--cw-teal)] text-white text-xs font-medium hover:bg-[var(--cw-teal-dark)]"
            >
              Apply 24 values
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPaste(false);
                setPasteError(null);
              }}
              className="px-3 py-1 rounded-md border border-[var(--cw-border)] text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showTable && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 p-2.5 rounded-xl border border-[var(--cw-border)] bg-white">
          {values.map((val, h) => (
            <label key={h} className="flex flex-col gap-0.5">
              <span className="text-[10px] font-mono-num text-[var(--cw-ink-soft)]">
                {formatHour(h)}
              </span>
              <input
                type="number"
                min={0}
                max={50000}
                value={val}
                onChange={(e) => {
                  const parsed = Math.max(
                    0,
                    Math.min(50000, Number(e.target.value) || 0)
                  );
                  const next = [...values];
                  next[h] = parsed;
                  onChange(next);
                }}
                className="w-full rounded border border-[var(--cw-border)] px-1.5 py-1 text-xs font-mono-num bg-[#faf8f4]"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
