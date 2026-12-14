export type IssueSeverity = "critical" | "warning" | "polish";
export type IssueCategory =
  | "mobile-layout"
  | "cta-conversion"
  | "contrast-wcag"
  | "broken-media"
  | "typography"
  | "brand-polish";

export interface IssuePin {
  /** Normalized 0-100 coordinates on the viewport screenshot */
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  viewport: "desktop" | "mobile";
}

export interface AuditIssue {
  id: string;
  title: string;
  severity: IssueSeverity;
  category: IssueCategory;
  viewport: "desktop" | "mobile" | "both";
  selector: string;
  measured: string;
  expected: string;
  croImpact: string;
  fixSummary: string;
  cssPatch?: string;
  pin?: IssuePin;
}

export interface ViewportMetrics {
  viewport: "desktop" | "mobile";
  width: number;
  height: number;
  loadTimeMs: number;
  horizontalOverflowPx: number;
  brokenImagesCount: number;
  missingAltCount: number;
  smallTapTargetsCount: number;
  lowContrastCount: number;
  primaryCtaAboveFold: boolean;
  primaryCtaLabel?: string;
  screenshotDataUrl?: string;
}

export interface NebiusRuntimeMetrics {
  provider: "nebius-token-factory" | "deterministic-fallback";
  endpoint: string;
  model: string;
  latencyMs: number;
  tokensPerSec: number;
  promptTokens: number;
  completionTokens: number;
  live: boolean;
}

export interface LuxorExecutionProof {
  mode: "luxor-sandbox" | "html-fallback";
  sandboxId?: string;
  snapshotId?: string;
  bootAndRunMs: number;
  usedRealBrowser: boolean;
  note: string;
}

export interface BaselineDelta {
  previousScore: number;
  scoreDelta: number;
  previousAuditedAt: string;
  resolvedIssuesCount: number;
}

export interface AuditReport {
  id: string;
  url: string;
  hostname: string;
  pageTitle: string;
  auditedAt: string;
  overallScore: number;
  scores: {
    mobileUx: number;
    conversionClarity: number;
    wcagAccessibility: number;
    visualCraft: number;
  };
  executiveSummary: string;
  issues: AuditIssue[];
  desktop: ViewportMetrics;
  mobile: ViewportMetrics;
  cursorFixPrompt: string;
  nebius: NebiusRuntimeMetrics;
  luxor: LuxorExecutionProof;
  baselineDelta?: BaselineDelta;
  isDemo?: boolean;
}

export interface RedactedTurn {
  id: string;
  timestamp: string;
  channel: "linq" | "web-brain";
  senderRedacted: string;
  userMessageRedacted: string;
  assistantReply: string;
  auditedUrl?: string;
  score?: number;
  latencyMs: number;
}
