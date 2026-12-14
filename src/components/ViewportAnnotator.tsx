"use client";

import { Monitor, Smartphone } from "lucide-react";
import type { AuditIssue, ViewportMetrics } from "@/lib/types";

interface ViewportAnnotatorProps {
  activeViewport: "mobile" | "desktop";
  onViewportChange: (vp: "mobile" | "desktop") => void;
  desktop: ViewportMetrics;
  mobile: ViewportMetrics;
  hostname: string;
  pageTitle: string;
  issues: AuditIssue[];
  selectedIssueId: string | null;
  onSelectIssue: (id: string) => void;
}

function severityPinClasses(severity: AuditIssue["severity"], selected: boolean) {
  if (severity === "critical") {
    return selected
      ? "bg-rose-500 text-white ring-4 ring-rose-500/40 scale-110"
      : "bg-rose-500/90 text-white ring-2 ring-rose-500/30 hover:scale-105";
  }
  if (severity === "warning") {
    return selected
      ? "bg-amber-400 text-zinc-950 ring-4 ring-amber-400/40 scale-110"
      : "bg-amber-400/90 text-zinc-950 ring-2 ring-amber-400/30 hover:scale-105";
  }
  return selected
    ? "bg-sky-400 text-zinc-950 ring-4 ring-sky-400/40 scale-110"
    : "bg-sky-400/90 text-zinc-950 ring-2 ring-sky-400/30 hover:scale-105";
}

function WireframePreview({
  viewport,
  hostname,
  pageTitle,
  metrics,
}: {
  viewport: "desktop" | "mobile";
  hostname: string;
  pageTitle: string;
  metrics: ViewportMetrics;
}) {
  const isMobile = viewport === "mobile";

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#13161E] to-[#0B0D12] p-4 text-left select-none">
      {/* Subtle architectural grid */}
      <div className="sg-grid-bg pointer-events-none absolute inset-0 opacity-60" />

      {/* Top nav skeleton */}
      <div className="relative flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <div className="h-3.5 w-3.5 rounded bg-emerald-400/70" />
          <span className="truncate font-mono text-[11px] text-zinc-300">
            {hostname}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {!isMobile && (
            <>
              <div className="h-2 w-10 rounded-full bg-white/15" />
              <div className="h-2 w-10 rounded-full bg-white/15" />
            </>
          )}
          <div className="h-5 w-5 rounded bg-white/15" />
          <div className="h-5 w-5 rounded bg-white/15" />
        </div>
      </div>

      {/* Hero skeleton */}
      <div
        className={`relative mt-5 grid gap-4 ${
          isMobile ? "grid-cols-1" : "grid-cols-12 items-center"
        }`}
      >
        <div className={isMobile ? "space-y-3" : "col-span-7 space-y-3.5"}>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-zinc-400">
            {metrics.width}×{metrics.height} · {metrics.loadTimeMs}ms
          </div>
          <div className="text-base font-semibold leading-snug text-zinc-100 line-clamp-2">
            {pageTitle}
          </div>
          <div className="space-y-1.5">
            <div className="h-2.5 w-11/12 rounded bg-white/15" />
            <div className="h-2.5 w-4/5 rounded bg-white/10" />
          </div>

          {metrics.horizontalOverflowPx > 0 && (
            <div className="-mr-8 flex gap-2 overflow-visible pt-1">
              <div className="h-7 w-28 shrink-0 rounded border border-rose-500/40 bg-rose-500/10" />
              <div className="h-7 w-28 shrink-0 rounded border border-rose-500/40 bg-rose-500/10" />
              <div className="h-7 w-28 shrink-0 rounded border border-rose-500/60 bg-rose-500/20" />
            </div>
          )}

          <div className="pt-2">
            <div className="inline-flex items-center rounded-lg bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-950">
              {metrics.primaryCtaLabel || "Primary Action CTA"}
            </div>
          </div>
        </div>

        <div
          className={`${
            isMobile ? "h-28" : "col-span-5 h-44"
          } flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]`}
        >
          <span className="font-mono text-[10px] text-zinc-500">
            {metrics.brokenImagesCount > 0
              ? `${metrics.brokenImagesCount} broken img`
              : "Rendered Media Surface"}
          </span>
        </div>
      </div>

      {/* Simulated clipped mobile bar when CTA not above fold */}
      {isMobile && !metrics.primaryCtaAboveFold && (
        <div className="absolute inset-x-0 bottom-0 border-t border-rose-500/40 bg-rose-950/80 px-3 py-2.5 backdrop-blur">
          <div className="flex items-center justify-between font-mono text-[10px] text-rose-200">
            <span>Sticky banner / fold clip zone</span>
            <span className="rounded bg-rose-500/30 px-1.5 py-0.5">CTA Blocked</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ViewportAnnotator({
  activeViewport,
  onViewportChange,
  desktop,
  mobile,
  hostname,
  pageTitle,
  issues,
  selectedIssueId,
  onSelectIssue,
}: ViewportAnnotatorProps) {
  const currentMetrics = activeViewport === "mobile" ? mobile : desktop;
  const pinnedIssues = issues
    .map((issue, index) => ({ issue, number: index + 1 }))
    .filter(
      ({ issue }) =>
        issue.pin &&
        (issue.pin.viewport === activeViewport || issue.viewport === "both")
    );

  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-[#0D0F14] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#08090C] p-1">
          <button
            type="button"
            onClick={() => onViewportChange("mobile")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeViewport === "mobile"
                ? "bg-white text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Mobile 390px
            {mobile.horizontalOverflowPx > 0 && (
              <span className="ml-1 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-400">
                +{mobile.horizontalOverflowPx}px
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onViewportChange("desktop")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeViewport === "desktop"
                ? "bg-white text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Desktop 1440px
          </button>
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-400 tabular-nums">
          <span>
            Overflow:{" "}
            <strong
              className={
                currentMetrics.horizontalOverflowPx > 0
                  ? "text-rose-400"
                  : "text-emerald-400"
              }
            >
              {currentMetrics.horizontalOverflowPx}px
            </strong>
          </span>
          <span>
            Load: <strong className="text-zinc-200">{currentMetrics.loadTimeMs}ms</strong>
          </span>
        </div>
      </div>

      {/* Device Frame Stage */}
      <div className="sg-grid-bg relative flex min-h-[420px] items-center justify-center rounded-xl border border-white/[0.07] bg-[#07080B] p-4 sm:p-6">
        <div
          className={`relative overflow-hidden border border-white/15 bg-[#0F1117] shadow-2xl transition-all duration-300 ${
            activeViewport === "mobile"
              ? "aspect-[390/680] w-full max-w-[270px] rounded-[28px]"
              : "aspect-[16/10] w-full rounded-xl"
          }`}
        >
          {/* Browser / Phone Chrome */}
          <div className="flex items-center justify-between border-b border-white/10 bg-[#141720] px-3 py-2">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500/70" />
              <span className="h-2 w-2 rounded-full bg-amber-400/70" />
              <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
            </div>
            <span className="max-w-[160px] truncate font-mono text-[10px] text-zinc-400">
              {hostname}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
              {currentMetrics.screenshotDataUrl ? "LIVE" : "DOM"}
            </span>
          </div>

          {/* Real Chromium Screenshot OR High-craft DOM Surface */}
          <div className="relative h-[calc(100%-30px)] w-full">
            {currentMetrics.screenshotDataUrl ? (
              <img
                src={currentMetrics.screenshotDataUrl}
                alt={`${hostname} ${activeViewport} screenshot`}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <WireframePreview
                viewport={activeViewport}
                hostname={hostname}
                pageTitle={pageTitle}
                metrics={currentMetrics}
              />
            )}

            {/* Interactive Coordinate Pins */}
            {pinnedIssues.map(({ issue, number }) => {
              const pin = issue.pin!;
              const selected = selectedIssueId === issue.id;
              return (
                <div key={issue.id}>
                  {selected && (
                    <div
                      style={{
                        left: `${Math.max(2, pin.xPct - pin.widthPct / 2)}%`,
                        top: `${Math.max(2, pin.yPct - pin.heightPct / 2)}%`,
                        width: `${Math.min(96, pin.widthPct)}%`,
                        height: `${Math.min(80, pin.heightPct)}%`,
                      }}
                      className="pointer-events-none absolute rounded-md border-2 border-dashed border-rose-400/90 bg-rose-500/10 transition-all"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectIssue(issue.id)}
                    style={{
                      left: `${pin.xPct}%`,
                      top: `${pin.yPct}%`,
                    }}
                    title={issue.title}
                    className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-mono text-[11px] font-bold shadow-lg transition-all ${severityPinClasses(
                      issue.severity,
                      selected
                    )}`}
                  >
                    {number}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-3 text-center font-mono text-[11px] text-zinc-500">
        Click any numbered pin on the viewport to inspect its exact selector, CRO impact & CSS fix.
      </p>
    </div>
  );
}
