import type { AuditIssue, ViewportMetrics } from "./types";

export function buildVisualDiffPrompt(params: {
  url: string;
  pageTitle: string;
  overallScore: number;
  desktop: ViewportMetrics;
  mobile: ViewportMetrics;
  issues: AuditIssue[];
}): string {
  const { url, pageTitle, overallScore, desktop, mobile, issues } = params;

  const critical = issues.filter((i) => i.severity === "critical");
  const warnings = issues.filter((i) => i.severity === "warning");
  const polish = issues.filter((i) => i.severity === "polish");

  const formatIssue = (issue: AuditIssue, idx: number) => {
    const lines = [
      `### ${idx + 1}. [${issue.severity.toUpperCase()}] ${issue.title} (${issue.viewport})`,
      `- **Selector:** \`${issue.selector}\``,
      `- **Measured:** ${issue.measured}`,
      `- **Target Spec:** ${issue.expected}`,
      `- **Conversion / UX Impact:** ${issue.croImpact}`,
      `- **Action:** ${issue.fixSummary}`,
    ];
    if (issue.cssPatch) {
      lines.push("```css", issue.cssPatch.trim(), "```");
    }
    return lines.join("\n");
  };

  const sections: string[] = [
    `# VISUAL_DIFF.md — ShipGuard QA Fix Contract`,
    ``,
    `> Paste this entire contract into **Cursor**, **Claude Code**, or **Windsurf** to fix verified live-browser UI & conversion regressions in one pass.`,
    ``,
    `- **Target URL:** ${url}`,
    `- **Page Title:** ${pageTitle || "Untitled"}`,
    `- **Current ShipGuard Score:** ${overallScore}/100`,
    `- **Desktop (${desktop.width}×${desktop.height}):** overflow \`${desktop.horizontalOverflowPx}px\`, broken images \`${desktop.brokenImagesCount}\`, primary CTA above fold: \`${desktop.primaryCtaAboveFold}\``,
    `- **Mobile (${mobile.width}×${mobile.height}):** overflow \`${mobile.horizontalOverflowPx}px\`, small tap targets (<44px): \`${mobile.smallTapTargetsCount}\`, low contrast nodes: \`${mobile.lowContrastCount}\``,
    ``,
    `## Instructions for Coding Agent`,
    `1. Fix all **CRITICAL** issues first without altering unrelated layout containers or copy.`,
    `2. Preserve brand colors and design tokens where compliant; only tighten contrast, overflow, hit targets, and above-the-fold CTA hierarchy.`,
    `3. Re-test at both \`1440×900\` (desktop) and \`390×844\` (iPhone) after patching.`,
    ``,
  ];

  if (critical.length > 0) {
    sections.push(`## Critical Conversion & Layout Blockers (${critical.length})`, ``);
    critical.forEach((issue, idx) => sections.push(formatIssue(issue, idx), ``));
  }

  if (warnings.length > 0) {
    sections.push(`## High-Impact Warnings (${warnings.length})`, ``);
    warnings.forEach((issue, idx) => sections.push(formatIssue(issue, idx), ``));
  }

  if (polish.length > 0) {
    sections.push(`## Visual Craft & Polish (${polish.length})`, ``);
    polish.forEach((issue, idx) => sections.push(formatIssue(issue, idx), ``));
  }

  return sections.join("\n").trim();
}
