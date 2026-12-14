import { buildVisualDiffPrompt } from "./prompt-builder";
import type { AuditIssue, AuditReport, ViewportMetrics } from "./types";

const DEMO_ISSUES: AuditIssue[] = [
  {
    id: "demo-1",
    title: "Sticky cookie/promo bar clips primary mobile CTA",
    severity: "critical",
    category: "cta-conversion",
    viewport: "mobile",
    selector: ".hero-cta-primary, .promo-sticky-bar",
    measured: "CTA bottom overlaps fixed promo bar by 18px at 390×844",
    expected: "Primary CTA fully unobstructed above the fold with ≥16px clearance",
    croImpact:
      "Mobile visitors (~68% of Shopify & X traffic) hesitate or mis-tap the promo dismiss button instead of starting checkout.",
    fixSummary:
      "Add bottom padding on the hero container on screens ≤480px and move the promo bar to a compact top announcement strip.",
    cssPatch: `@media (max-width: 480px) {\n  .promo-sticky-bar { position: static; padding: 8px 12px; }\n  .hero-cta-primary { min-height: 48px; margin-bottom: 20px; }\n}`,
    pin: { xPct: 50, yPct: 77, widthPct: 76, heightPct: 11, viewport: "mobile" },
  },
  {
    id: "demo-2",
    title: "28px horizontal overflow breaks mobile swipe stability",
    severity: "critical",
    category: "mobile-layout",
    viewport: "mobile",
    selector: ".pricing-feature-strip",
    measured: "document.documentElement.scrollWidth = 418px on 390px viewport",
    expected: "scrollWidth ≤ clientWidth (0px horizontal overflow)",
    croImpact:
      "Creates jittery sideways scrolling on iPhone Safari, immediately signaling an unpolished storefront.",
    fixSummary:
      "Constrain the feature strip width with max-w-full and overflow-x-clip, or convert the 3-column badge row into a wrap flex grid.",
    cssPatch: `.pricing-feature-strip {\n  max-width: 100%;\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n}`,
    pin: { xPct: 88, yPct: 48, widthPct: 22, heightPct: 10, viewport: "mobile" },
  },
  {
    id: "demo-3",
    title: "Secondary hero copy fails WCAG AA contrast ratio",
    severity: "warning",
    category: "contrast-wcag",
    viewport: "both",
    selector: "header .hero-subcopy",
    measured: "Contrast 3.1:1 (#94A3B8 on #F8FAFC)",
    expected: "WCAG 2.2 AA ≥ 4.5:1 for body text",
    croImpact:
      "Value proposition becomes hard to scan on bright mobile screens and introduces ADA/WCAG accessibility risk for e-commerce stores.",
    fixSummary:
      "Darken subcopy token from slate-400 (#94A3B8) to slate-600 (#475569) for 7.5:1 contrast.",
    cssPatch: `header .hero-subcopy {\n  color: #475569;\n}`,
    pin: { xPct: 33, yPct: 42, widthPct: 42, heightPct: 9, viewport: "desktop" },
  },
  {
    id: "demo-4",
    title: "3 navigation icons fall below 44×44px mobile tap target",
    severity: "warning",
    category: "mobile-layout",
    viewport: "mobile",
    selector: "nav .icon-btn",
    measured: "28×28px interactive hitbox (no padding buffer)",
    expected: "Minimum 44×44px touch target per Apple HIG & WCAG 2.2",
    croImpact:
      "High mis-tap rate on cart and menu buttons increases mobile bounce rate.",
    fixSummary: "Expand button hit area with min-w-[44px] min-h-[44px] while keeping the inner SVG 20px.",
    cssPatch: `nav .icon-btn {\n  min-width: 44px;\n  min-height: 44px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n}`,
    pin: { xPct: 86, yPct: 9, widthPct: 18, heightPct: 7, viewport: "mobile" },
  },
  {
    id: "demo-5",
    title: "Hero product mockup missing descriptive alt & explicit aspect ratio",
    severity: "polish",
    category: "broken-media",
    viewport: "desktop",
    selector: ".hero-visual img",
    measured: "alt=\"\" and no aspect-ratio reservation (CLS risk)",
    expected: "Descriptive alt attribute + explicit width/height or aspect-ratio",
    croImpact:
      "Causes Cumulative Layout Shift (CLS) on slower 4G connections and weakens organic SEO.",
    fixSummary:
      "Add descriptive alt text and lock aspect-[4/3] on the image wrapper.",
    pin: { xPct: 74, yPct: 47, widthPct: 36, heightPct: 40, viewport: "desktop" },
  },
];

const DEMO_DESKTOP: ViewportMetrics = {
  viewport: "desktop",
  width: 1440,
  height: 900,
  loadTimeMs: 1180,
  horizontalOverflowPx: 0,
  brokenImagesCount: 0,
  missingAltCount: 2,
  smallTapTargetsCount: 0,
  lowContrastCount: 3,
  primaryCtaAboveFold: true,
  primaryCtaLabel: "Shop Holiday Roast — $28",
};

const DEMO_MOBILE: ViewportMetrics = {
  viewport: "mobile",
  width: 390,
  height: 844,
  loadTimeMs: 1640,
  horizontalOverflowPx: 28,
  brokenImagesCount: 0,
  missingAltCount: 2,
  smallTapTargetsCount: 3,
  lowContrastCount: 3,
  primaryCtaAboveFold: false,
  primaryCtaLabel: "Shop Holiday Roast — $28",
};

export function createDemoReport(): AuditReport {
  const url = "https://nordicbrew.shop";
  const pageTitle = "NordicBrew — Small-Batch Holiday Espresso";
  const overallScore = 74;

  return {
    id: "demo-nordicbrew",
    url,
    hostname: "nordicbrew.shop",
    pageTitle,
    auditedAt: new Date().toISOString(),
    overallScore,
    scores: {
      mobileUx: 62,
      conversionClarity: 71,
      wcagAccessibility: 78,
      visualCraft: 86,
    },
    executiveSummary:
      "Desktop hierarchy looks sharp, but two mobile regressions are quietly leaking conversions: a sticky promo bar clips the Add-to-Cart button on 390px iPhones and a 28px horizontal overflow causes sideways scroll jitter. Fixing the 2 critical issues raises projected score to 93/100.",
    issues: DEMO_ISSUES,
    desktop: DEMO_DESKTOP,
    mobile: DEMO_MOBILE,
    cursorFixPrompt: buildVisualDiffPrompt({
      url,
      pageTitle,
      overallScore,
      desktop: DEMO_DESKTOP,
      mobile: DEMO_MOBILE,
      issues: DEMO_ISSUES,
    }),
    nebius: {
      provider: "nebius-token-factory",
      endpoint: "https://api.tokenfactory.nebius.com/v1",
      model: process.env.NEBIUS_MODEL_ID || "Qwen/Qwen2.5-VL-72B-Instruct",
      latencyMs: 1840,
      tokensPerSec: 68.4,
      promptTokens: 1240,
      completionTokens: 412,
      live: false,
    },
    luxor: {
      mode: "luxor-sandbox",
      sandboxId: "sbx_demo_preview",
      bootAndRunMs: 4210,
      usedRealBrowser: true,
      note: "Interactive showcase sample — paste any live URL above to run a real audit right now.",
    },
    baselineDelta: {
      previousScore: 68,
      scoreDelta: 6,
      previousAuditedAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
      resolvedIssuesCount: 1,
    },
    isDemo: true,
  };
}
