"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Box,
  Check,
  Code2,
  Copy,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { AuditIssue, AuditReport } from "@/lib/types";
import { NebiusModelBadge } from "./NebiusModelBadge";
import { ViewportAnnotator } from "./ViewportAnnotator";

interface AuditReportViewProps {
  report: AuditReport;
  onReaudit?: (url: string) => void;
  reloading?: boolean;
}

function scoreColor(score: number): string {
  if (score >= 85) return "text-emerald-400";
  if (score >= 65) return "text-amber-300";
  return "text-rose-400";
}

function severityBadge(severity: AuditIssue["severity"]) {
  if (severity === "critical") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-300">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-200">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-200">
      <Sparkles className="h-3 w-3" />
      Polish
    </span>
  );
}

export function AuditReportView({
  report,
  onReaudit,
  reloading,
}: AuditReportViewProps) {
  const [activeViewport, setActiveViewport] = useState<"mobile" | "desktop">("mobile");
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(
    report.issues[0]?.id ?? null
  );
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);

  const handleSelectIssue = (issue: AuditIssue) => {
    setSelectedIssueId(issue.id);
    if (issue.pin?.viewport) {
      setActiveViewport(issue.pin.viewport);
    } else if (issue.viewport === "desktop" || issue.viewport === "mobile") {
      setActiveViewport(issue.viewport);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(report.cursorFixPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      setShowPromptPreview(true);
    }
  };

  const subScores = [
    { label: "Mobile UX", value: report.scores.mobileUx },
    { label: "Conversion Clarity", value: report.scores.conversionClarity },
    { label: "WCAG Contrast & Alt", value: report.scores.wcagAccessibility },
    { label: "Visual Craft", value: report.scores.visualCraft },
  ];

  return (
    <section className="space-y-5">
      {/* Top Executive Scorecard */}
      <div className="rounded-2xl border border-white/10 bg-[#0D0F14] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {report.isDemo && (
                <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber-200">
                  Interactive Showcase Sample
                </span>
              )}
              <a
                href={report.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-300 transition hover:text-white"
              >
                {report.url}
                <ExternalLink className="h-3 w-3 text-zinc-500" />
              </a>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {report.pageTitle}
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
              {report.executiveSummary}
            </p>
          </div>

          {/* Score + Baseline Delta */}
          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#08090C] px-5 py-3.5">
            <div className="text-right">
              <div className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                ShipGuard Score
              </div>
              <div className={`font-mono text-4xl font-bold tabular-nums ${scoreColor(report.overallScore)}`}>
                {report.overallScore}
                <span className="text-base font-normal text-zinc-500">/100</span>
              </div>
              {report.baselineDelta && (
                <div className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-emerald-300">
                  <TrendingUp className="h-3 w-3" />
                  {report.baselineDelta.scoreDelta >= 0 ? "+" : ""}
                  {report.baselineDelta.scoreDelta} vs baseline ({report.baselineDelta.previousScore})
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Telemetry & Proof Row (Nebius + Luxor + Actions) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <NebiusModelBadge metrics={report.nebius} />

            <div
              title={report.luxor.note}
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1 font-mono text-[11px] text-sky-200 tabular-nums"
            >
              <Box className="h-3 w-3 text-sky-300" />
              <span>
                {report.luxor.mode === "luxor-sandbox"
                  ? `Luxor Sandbox · ${report.luxor.sandboxId?.slice(0, 12) || "live"}`
                  : "HTML Structural Mode"}
              </span>
              <span className="text-white/30">|</span>
              <span>{report.luxor.bootAndRunMs} ms</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onReaudit && !report.isDemo && (
              <button
                type="button"
                disabled={reloading}
                onClick={() => onReaudit(report.url)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reloading ? "animate-spin" : ""}`} />
                Re-audit vs Baseline
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowPromptPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            >
              <Code2 className="h-3.5 w-3.5" />
              {showPromptPreview ? "Hide VISUAL_DIFF.md" : "Preview VISUAL_DIFF.md"}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyPrompt()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied Cursor Fix Prompt
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Cursor Fix Contract
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4 Dimension Breakdown */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {subScores.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-white/[0.07] bg-[#08090C] p-3"
            >
              <div className="text-[11px] text-zinc-400">{item.label}</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className={`font-mono text-xl font-semibold tabular-nums ${scoreColor(item.value)}`}>
                  {item.value}
                </span>
                <span className="font-mono text-[10px] text-zinc-600">/100</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${item.value}%` }}
                  className={`h-full rounded-full ${
                    item.value >= 85
                      ? "bg-emerald-400"
                      : item.value >= 65
                      ? "bg-amber-400"
                      : "bg-rose-500"
                  }`}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Expandable VISUAL_DIFF.md Contract */}
        {showPromptPreview && (
          <div className="mt-5 rounded-xl border border-emerald-400/25 bg-[#06080B] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-xs font-medium text-emerald-300">
                VISUAL_DIFF.md — Paste directly into Cursor / Claude Code
              </span>
              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="font-mono text-[11px] text-zinc-300 underline hover:text-white"
              >
                {copiedPrompt ? "Copied!" : "Copy markdown"}
              </button>
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-300">
              {report.cursorFixPrompt}
            </pre>
          </div>
        )}
      </div>

      {/* Main Split: Visual Annotator (Left) + Issue Cards (Right) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <ViewportAnnotator
            activeViewport={activeViewport}
            onViewportChange={setActiveViewport}
            desktop={report.desktop}
            mobile={report.mobile}
            hostname={report.hostname}
            pageTitle={report.pageTitle}
            issues={report.issues}
            selectedIssueId={selectedIssueId}
            onSelectIssue={(id) => setSelectedIssueId(id)}
          />
        </div>

        <div className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              Detected Visual &amp; Conversion Issues ({report.issues.length})
            </h3>
            <span className="font-mono text-[11px] text-zinc-500">
              Click card to locate on viewport
            </span>
          </div>

          {report.issues.map((issue, idx) => {
            const selected = selectedIssueId === issue.id;
            return (
              <div
                key={issue.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectIssue(issue)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") handleSelectIssue(issue);
                }}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  selected
                    ? "border-emerald-400/50 bg-[#121620] shadow-[0_0_0_1px_rgba(52,211,153,0.18)]"
                    : "border-white/10 bg-[#0D0F14] hover:border-white/20"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 font-mono text-[11px] font-semibold text-zinc-200">
                      {idx + 1}
                    </span>
                    <h4 className="text-sm font-semibold text-zinc-100">
                      {issue.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {severityBadge(issue.severity)}
                    <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                      {issue.viewport}
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 rounded-xl border border-white/[0.06] bg-[#08090C] p-3 font-mono text-[11px]">
                  <div className="flex flex-wrap gap-x-2">
                    <span className="text-zinc-500">Selector:</span>
                    <code className="text-sky-300">{issue.selector}</code>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <span className="text-zinc-500">Measured:</span>
                    <span className="text-rose-300">{issue.measured}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <span className="text-zinc-500">Expected:</span>
                    <span className="text-emerald-300">{issue.expected}</span>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-zinc-300">
                  <strong className="text-zinc-100">CRO Impact:</strong> {issue.croImpact}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  <strong className="text-zinc-200">Fix:</strong> {issue.fixSummary}
                </p>

                {selected && issue.cssPatch && (
                  <pre className="mt-3 overflow-x-auto rounded-lg border border-white/10 bg-[#06070A] p-3 font-mono text-[11px] text-emerald-200">
                    {issue.cssPatch}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
