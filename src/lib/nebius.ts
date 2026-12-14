import type { BrowserAuditResult, RawFinding } from "./luxor";
import type { AuditIssue, NebiusRuntimeMetrics } from "./types";

const NEBIUS_BASE_URL = "https://api.tokenfactory.nebius.com/v1";

export interface NebiusAuditSynthesis {
  overallScore: number;
  scores: {
    mobileUx: number;
    conversionClarity: number;
    wcagAccessibility: number;
    visualCraft: number;
  };
  executiveSummary: string;
  issues: AuditIssue[];
  nebius: NebiusRuntimeMetrics;
}

function deterministicFallback(browserResult: BrowserAuditResult, note?: string): NebiusAuditSynthesis {
  const started = Date.now();
  const issues: AuditIssue[] = [];

  const mapFinding = (f: RawFinding, idx: number): AuditIssue => {
    switch (f.kind) {
      case "overflow":
        return {
          id: `det-${idx}`,
          title: `Horizontal overflow breaks ${f.viewport} layout stability`,
          severity: "critical",
          category: "mobile-layout",
          viewport: f.viewport,
          selector: f.selector,
          measured: f.measured,
          expected: "scrollWidth <= viewport width (0px overflow)",
          croImpact: "Sideways scroll jitter makes mobile storefronts feel broken and increases bounce rate.",
          fixSummary: "Constrain oversized containers with max-w-full and overflow-x-clip, or switch rigid rows to flex-wrap.",
          cssPatch: `${f.selector} {\n  max-width: 100%;\n  overflow-x: clip;\n}`,
          pin: f.pin,
        };
      case "cta-below-fold":
        return {
          id: `det-${idx}`,
          title: "Primary conversion CTA is missing or pushed below the fold",
          severity: "critical",
          category: "cta-conversion",
          viewport: f.viewport,
          selector: f.selector,
          measured: f.measured,
          expected: "One clear, high-contrast primary CTA visible within initial viewport",
          croImpact: "Visitors who cannot see the next step in 3 seconds drop off before scrolling.",
          fixSummary: "Tighten hero vertical spacing and place a single primary CTA button with >=48px height above the fold.",
          cssPatch: `${f.selector} {\n  min-height: 48px;\n  display: inline-flex;\n  align-items: center;\n}`,
          pin: f.pin,
        };
      case "broken-image":
        return {
          id: `det-${idx}`,
          title: "Broken image asset rendered on page",
          severity: "critical",
          category: "broken-media",
          viewport: f.viewport,
          selector: f.selector,
          measured: f.measured,
          expected: "All visible images load with naturalWidth > 0",
          croImpact: "Broken product or hero imagery immediately destroys buyer trust.",
          fixSummary: "Fix the broken image URL, verify CDN CORS/hotlink headers, and add a fallback placeholder.",
          pin: f.pin,
        };
      case "small-tap-targets":
        return {
          id: `det-${idx}`,
          title: "Mobile interactive targets smaller than 44×44px",
          severity: "warning",
          category: "mobile-layout",
          viewport: "mobile",
          selector: f.selector,
          measured: f.measured,
          expected: "Minimum 44×44px touch target per Apple HIG & WCAG 2.2",
          croImpact: "Mis-taps on navigation, cart, or close buttons frustrate mobile shoppers.",
          fixSummary: "Add min-w-[44px] min-h-[44px] touch padding around icon buttons and compact links.",
          cssPatch: `${f.selector} {\n  min-width: 44px;\n  min-height: 44px;\n}`,
          pin: f.pin,
        };
      case "low-contrast":
        return {
          id: `det-${idx}`,
          title: "Text contrast falls below WCAG 2.2 AA threshold",
          severity: "warning",
          category: "contrast-wcag",
          viewport: f.viewport,
          selector: f.selector,
          measured: f.measured,
          expected: "Contrast ratio >= 4.5:1 for body text (>= 3:1 for large headings)",
          croImpact: "Low-contrast copy hurts readability on bright phone screens and creates accessibility compliance risk.",
          fixSummary: "Darken text color token or increase background surface separation to pass WCAG AA.",
          pin: f.pin,
        };
      case "missing-viewport":
        return {
          id: `det-${idx}`,
          title: "Missing responsive viewport meta tag",
          severity: "critical",
          category: "mobile-layout",
          viewport: "mobile",
          selector: f.selector,
          measured: f.measured,
          expected: '<meta name="viewport" content="width=device-width, initial-scale=1">',
          croImpact: "Mobile browsers render a shrunken desktop page that requires pinch-zooming.",
          fixSummary: "Add the standard responsive viewport meta tag inside <head>.",
          pin: f.pin,
        };
      case "missing-h1":
        return {
          id: `det-${idx}`,
          title: "Missing clear <h1> hero headline",
          severity: "warning",
          category: "typography",
          viewport: "both",
          selector: f.selector,
          measured: f.measured,
          expected: "Single semantic <h1> stating clear value proposition above the fold",
          croImpact: "Weakens visual hierarchy, first-impression clarity, and search engine indexing.",
          fixSummary: "Promote the main above-the-fold value proposition to a crisp <h1>.",
          pin: f.pin,
        };
      case "missing-alt":
      default:
        return {
          id: `det-${idx}`,
          title: "Images missing descriptive alt attributes",
          severity: "polish",
          category: "contrast-wcag",
          viewport: "both",
          selector: f.selector,
          measured: f.measured,
          expected: "All meaningful images carry concise, descriptive alt text",
          croImpact: "Impacts screen-reader accessibility compliance (WCAG) and product image SEO.",
          fixSummary: "Add descriptive alt text to hero and product images; use alt=\"\" only for purely decorative graphics.",
          pin: f.pin,
        };
    }
  };

  browserResult.findings.forEach((f, idx) => issues.push(mapFinding(f, idx)));

  if (issues.length === 0) {
    issues.push({
      id: "det-clean",
      title: "Core layout & accessibility checks passed — consider above-the-fold CRO polish",
      severity: "polish",
      category: "brand-polish",
      viewport: "both",
      selector: "main",
      measured: `0px overflow, 0 broken images, load ${browserResult.desktop.loadTimeMs}ms`,
      expected: "Sub-1.5s visual stability + clear social proof near primary CTA",
      croImpact: "Adding concise trust proof right below the primary CTA typically lifts conversion by 8-15%.",
      fixSummary: "Enable Luxor + Nebius Vision keys for deep visual hierarchy & brand-consistency scoring.",
    });
  }

  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const polishCount = issues.filter((i) => i.severity === "polish").length;

  const mobileUx = Math.max(35, 96 - (browserResult.mobile.horizontalOverflowPx > 0 ? 22 : 0) - browserResult.mobile.smallTapTargetsCount * 4 - (!browserResult.mobile.primaryCtaAboveFold ? 14 : 0));
  const conversionClarity = Math.max(40, 94 - (!browserResult.desktop.primaryCtaAboveFold ? 14 : 0) - (!browserResult.mobile.primaryCtaAboveFold ? 16 : 0) - criticalCount * 6);
  const wcagAccessibility = Math.max(40, 96 - browserResult.mobile.lowContrastCount * 5 - Math.min(18, browserResult.desktop.missingAltCount * 3));
  const visualCraft = Math.max(48, 92 - criticalCount * 10 - warningCount * 5 - polishCount * 2);
  const overallScore = Math.round(mobileUx * 0.3 + conversionClarity * 0.3 + wcagAccessibility * 0.2 + visualCraft * 0.2);

  const summary =
    criticalCount > 0
      ? `Detected ${criticalCount} critical and ${warningCount} warning visual/CRO issues on ${new URL(browserResult.url).hostname}. Prioritize mobile layout & primary CTA fixes first.${note ? ` (${note})` : ""}`
      : `Clean structural baseline (${overallScore}/100) with ${warningCount} warnings and ${polishCount} polish opportunities.${note ? ` (${note})` : ""}`;

  return {
    overallScore,
    scores: {
      mobileUx,
      conversionClarity,
      wcagAccessibility,
      visualCraft,
    },
    executiveSummary: summary,
    issues,
    nebius: {
      provider: "deterministic-fallback",
      endpoint: NEBIUS_BASE_URL,
      model: process.env.NEBIUS_MODEL_ID || "Qwen/Qwen2.5-VL-72B-Instruct",
      latencyMs: Math.max(12, Date.now() - started),
      tokensPerSec: 0,
      promptTokens: 0,
      completionTokens: 0,
      live: false,
    },
  };
}

export async function synthesizeWithNebius(
  browserResult: BrowserAuditResult
): Promise<NebiusAuditSynthesis> {
  const apiKey = process.env.NEBIUS_API_KEY?.trim();
  if (!apiKey) {
    return deterministicFallback(browserResult, "Add NEBIUS_API_KEY for live Nebius Token Factory AI synthesis");
  }

  const hasScreenshots = Boolean(
    browserResult.desktop.screenshotDataUrl && browserResult.mobile.screenshotDataUrl
  );
  const modelId = hasScreenshots
    ? process.env.NEBIUS_MODEL_ID?.trim() || "Qwen/Qwen2.5-VL-72B-Instruct"
    : process.env.NEBIUS_TEXT_MODEL_ID?.trim() ||
      process.env.NEBIUS_MODEL_ID?.trim() ||
      "meta-llama/Llama-3.3-70B-Instruct";

  const systemPrompt = `You are ShipGuard, a senior product designer and CRO visual QA auditor.
Analyze the measured DOM/CSS metrics (and screenshots when attached) for a live website across Desktop (1440px) and Mobile (390px).
Return ONLY valid JSON matching this exact shape (no markdown fences):
{
  "overallScore": number (0-100),
  "scores": { "mobileUx": number, "conversionClarity": number, "wcagAccessibility": number, "visualCraft": number },
  "executiveSummary": "2 crisp sentences explaining biggest conversion/UI risk and upside",
  "issues": [
    {
      "id": "issue-1",
      "title": "short specific issue title",
      "severity": "critical" | "warning" | "polish",
      "category": "mobile-layout" | "cta-conversion" | "contrast-wcag" | "broken-media" | "typography" | "brand-polish",
      "viewport": "desktop" | "mobile" | "both",
      "selector": "exact CSS selector from findings or inferred element",
      "measured": "exact measured value",
      "expected": "target design/WCAG/CRO standard",
      "croImpact": "why this hurts conversion or trust",
      "fixSummary": "exact actionable designer/developer fix",
      "cssPatch": "optional concise CSS patch",
      "pin": { "xPct": 50, "yPct": 50, "widthPct": 30, "heightPct": 12, "viewport": "mobile" | "desktop" }
    }
  ]
}
Keep to 3-6 highest-impact, concrete issues. Ground every issue in real measured findings or visible screenshot details — never invent fake pixel numbers.`;

  const telemetryBlock = JSON.stringify(
    {
      url: browserResult.url,
      pageTitle: browserResult.pageTitle,
      h1Text: browserResult.h1Text,
      desktop: { ...browserResult.desktop, screenshotDataUrl: undefined },
      mobile: { ...browserResult.mobile, screenshotDataUrl: undefined },
      findings: browserResult.findings,
    },
    null,
    2
  );

  const userContent: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: `Audit this live page using these measured DOM/CSS signals:\n${telemetryBlock}`,
    },
  ];

  if (hasScreenshots && browserResult.mobile.screenshotDataUrl) {
    userContent.push({
      type: "image_url",
      image_url: { url: browserResult.mobile.screenshotDataUrl },
    });
  }
  if (hasScreenshots && browserResult.desktop.screenshotDataUrl) {
    userContent.push({
      type: "image_url",
      image_url: { url: browserResult.desktop.screenshotDataUrl },
    });
  }

  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);

  try {
    const res = await fetch(`${NEBIUS_BASE_URL}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: modelId,
        temperature: 0.2,
        max_tokens: 1400,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: hasScreenshots ? userContent : (userContent[0].text as string) },
        ],
      }),
    });

    const latencyMs = Math.max(1, Date.now() - started);
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return deterministicFallback(browserResult, `Nebius HTTP ${res.status}: ${errText.slice(0, 80)}`);
    }

    const data = (await res.json()) as {
      model?: string;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
      choices?: Array<{ message?: { content?: string } }>;
    };

    const rawText = data.choices?.[0]?.message?.content?.trim() || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return deterministicFallback(browserResult, "Nebius returned non-JSON synthesis");
    }

    const parsed = JSON.parse(jsonMatch[0]) as {
      overallScore: number;
      scores: NebiusAuditSynthesis["scores"];
      executiveSummary: string;
      issues: AuditIssue[];
    };

    const completionTokens = data.usage?.completion_tokens ?? Math.max(120, Math.round(rawText.length / 4));
    const promptTokens = data.usage?.prompt_tokens ?? 0;
    const tokensPerSec = Math.round((completionTokens / (latencyMs / 1000)) * 10) / 10;

    return {
      overallScore: Math.max(0, Math.min(100, Math.round(parsed.overallScore || 75))),
      scores: {
        mobileUx: Math.max(0, Math.min(100, Math.round(parsed.scores?.mobileUx ?? 75))),
        conversionClarity: Math.max(0, Math.min(100, Math.round(parsed.scores?.conversionClarity ?? 75))),
        wcagAccessibility: Math.max(0, Math.min(100, Math.round(parsed.scores?.wcagAccessibility ?? 75))),
        visualCraft: Math.max(0, Math.min(100, Math.round(parsed.scores?.visualCraft ?? 75))),
      },
      executiveSummary: parsed.executiveSummary || "Visual QA synthesis completed via Nebius Token Factory.",
      issues: Array.isArray(parsed.issues) && parsed.issues.length > 0 ? parsed.issues : deterministicFallback(browserResult).issues,
      nebius: {
        provider: "nebius-token-factory",
        endpoint: NEBIUS_BASE_URL,
        model: data.model || modelId,
        latencyMs,
        tokensPerSec,
        promptTokens,
        completionTokens,
        live: true,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Nebius request failed";
    return deterministicFallback(browserResult, msg);
  } finally {
    clearTimeout(timer);
  }
}
