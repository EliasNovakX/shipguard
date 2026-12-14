import crypto from "node:crypto";
import { runBrowserAudit } from "./luxor";
import { synthesizeWithNebius } from "./nebius";
import { buildVisualDiffPrompt } from "./prompt-builder";
import { saveReportAndComputeDelta } from "./store";
import type { AuditReport } from "./types";

export async function runFullVisualAudit(rawUrl: string): Promise<AuditReport> {
  const browserResult = await runBrowserAudit(rawUrl);
  const synthesis = await synthesizeWithNebius(browserResult);

  const id = `sg_${crypto.randomBytes(4).toString("hex")}`;
  const hostname = new URL(browserResult.url).hostname;

  const cursorFixPrompt = buildVisualDiffPrompt({
    url: browserResult.url,
    pageTitle: browserResult.pageTitle,
    overallScore: synthesis.overallScore,
    desktop: browserResult.desktop,
    mobile: browserResult.mobile,
    issues: synthesis.issues,
  });

  const report: AuditReport = {
    id,
    url: browserResult.url,
    hostname,
    pageTitle: browserResult.pageTitle,
    auditedAt: new Date().toISOString(),
    overallScore: synthesis.overallScore,
    scores: synthesis.scores,
    executiveSummary: synthesis.executiveSummary,
    issues: synthesis.issues,
    desktop: browserResult.desktop,
    mobile: browserResult.mobile,
    cursorFixPrompt,
    nebius: synthesis.nebius,
    luxor: browserResult.luxor,
  };

  return saveReportAndComputeDelta(report);
}

export function formatSmsVerdict(report: AuditReport, appBaseUrl?: string): string {
  const crit = report.issues.filter((i) => i.severity === "critical");
  const topIssue = crit[0] || report.issues[0];
  const deltaStr = report.baselineDelta
    ? ` (${report.baselineDelta.scoreDelta >= 0 ? "+" : ""}${report.baselineDelta.scoreDelta} vs baseline)`
    : "";

  const lines = [
    `ShipGuard ${report.overallScore}/100${deltaStr} — ${report.hostname}`,
    `Mobile UX ${report.scores.mobileUx} · CRO ${report.scores.conversionClarity} · WCAG ${report.scores.wcagAccessibility}`,
  ];

  if (topIssue) {
    lines.push(`Top issue: ${topIssue.title} (${topIssue.viewport}).`);
  }

  const base = (appBaseUrl || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  if (base) {
    lines.push(`Full visual pins + Cursor fix prompt: ${base}/?report=${report.id}`);
  } else {
    lines.push(`Reply with another URL anytime to compare before/after.`);
  }

  return lines.join("\n");
}
