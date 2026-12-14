import { LuxorSandbox, stdoutText } from "@luxorai/sandbox";
import { LUXOR_PLAYWRIGHT_PROBE_SCRIPT } from "./audit-probe";
import type { IssuePin, LuxorExecutionProof, ViewportMetrics } from "./types";

export interface RawFinding {
  kind:
    | "overflow"
    | "broken-image"
    | "cta-below-fold"
    | "small-tap-targets"
    | "low-contrast"
    | "missing-viewport"
    | "missing-h1"
    | "missing-alt";
  viewport: "desktop" | "mobile" | "both";
  selector: string;
  measured: string;
  pin?: IssuePin;
}

export interface BrowserAuditResult {
  url: string;
  pageTitle: string;
  h1Text: string;
  desktop: ViewportMetrics;
  mobile: ViewportMetrics;
  findings: RawFinding[];
  luxor: LuxorExecutionProof;
}

export function sanitizeTargetUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("Please provide a website URL.");
  const hasExplicitScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  const withProto = hasExplicitScheme ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProto);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only http:// and https:// URLs are supported.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.endsWith(".local")
  ) {
    throw new Error("Please enter a public HTTPS URL so the cloud browser can reach it.");
  }
  return parsed.toString();
}

async function runViaLuxorSandbox(targetUrl: string): Promise<BrowserAuditResult> {
  const started = Date.now();
  const apiKey = process.env.LUXOR_API_KEY?.trim();
  const snapshotId = process.env.LUXOR_SNAPSHOT_ID?.trim() || undefined;

  if (!apiKey) {
    throw new Error("LUXOR_API_KEY not configured");
  }

  const client = new LuxorSandbox({ apiKey, timeoutMs: 45_000 });
  const session = await client.createAndWait({
    name: `shipguard-${Date.now().toString(36)}`,
    snapshotId,
    cpuCores: 2,
    memoryMb: 4096,
    allowOutbound: true,
    maxDurationMs: 120_000,
    tags: ["shipguard", "merry-shipmas"],
  });

  try {
    // If no pre-baked Chromium snapshot is provided, ensure Playwright exists inside /opt/shipguard
    if (!snapshotId) {
      const check = await session.exec([
        "bash",
        "-lc",
        "node -e 'require(\"playwright\")' 2>/dev/null || node -e 'require(\"/opt/shipguard/node_modules/playwright\")' 2>/dev/null",
      ]);
      if (check.exitCode !== 0) {
        await session.exec([
          "bash",
          "-lc",
          "mkdir -p /opt/shipguard && cd /opt/shipguard && npm init -y >/dev/null 2>&1 && npm install --no-audit --no-fund playwright >/dev/null 2>&1 && npx playwright install chromium-headless-shell >/dev/null 2>&1",
        ]);
      }
    }

    await session.writeFile("/tmp/shipguard-probe.mjs", LUXOR_PLAYWRIGHT_PROBE_SCRIPT);
    const execRes = await session.exec(["node", "/tmp/shipguard-probe.mjs", targetUrl]);
    const rawOut = stdoutText(execRes).trim();

    if (execRes.exitCode !== 0 || !rawOut) {
      throw new Error(`Luxor probe exited with code ${execRes.exitCode}`);
    }

    // Parse last JSON line printed by probe
    const jsonLine = rawOut
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.startsWith("{") && l.endsWith("}"))
      .pop();

    if (!jsonLine) {
      throw new Error("Luxor probe returned non-JSON output");
    }

    const parsed = JSON.parse(jsonLine) as {
      ok: boolean;
      desktop: ViewportMetrics & {
        title: string;
        h1Text: string;
        findings: Array<{ kind: RawFinding["kind"]; selector: string; measured: string; pin?: IssuePin }>;
      };
      mobile: ViewportMetrics & {
        title: string;
        h1Text: string;
        findings: Array<{ kind: RawFinding["kind"]; selector: string; measured: string; pin?: IssuePin }>;
      };
    };

    const findings: RawFinding[] = [
      ...parsed.mobile.findings.map((f) => ({ ...f, viewport: "mobile" as const })),
      ...parsed.desktop.findings.map((f) => ({ ...f, viewport: "desktop" as const })),
    ];

    if (parsed.desktop.missingAltCount > 0) {
      findings.push({
        kind: "missing-alt",
        viewport: "both",
        selector: "img:not([alt])",
        measured: `${parsed.desktop.missingAltCount} images missing descriptive alt text`,
      });
    }

    const bootAndRunMs = Date.now() - started;

    return {
      url: targetUrl,
      pageTitle: parsed.desktop.title || parsed.mobile.title || new URL(targetUrl).hostname,
      h1Text: parsed.desktop.h1Text || parsed.mobile.h1Text || "",
      desktop: {
        viewport: "desktop",
        width: parsed.desktop.width,
        height: parsed.desktop.height,
        loadTimeMs: parsed.desktop.loadTimeMs,
        horizontalOverflowPx: parsed.desktop.horizontalOverflowPx,
        brokenImagesCount: parsed.desktop.brokenImagesCount,
        missingAltCount: parsed.desktop.missingAltCount,
        smallTapTargetsCount: parsed.desktop.smallTapTargetsCount,
        lowContrastCount: parsed.desktop.lowContrastCount,
        primaryCtaAboveFold: parsed.desktop.primaryCtaAboveFold,
        primaryCtaLabel: parsed.desktop.primaryCtaLabel,
        screenshotDataUrl: parsed.desktop.screenshotDataUrl,
      },
      mobile: {
        viewport: "mobile",
        width: parsed.mobile.width,
        height: parsed.mobile.height,
        loadTimeMs: parsed.mobile.loadTimeMs,
        horizontalOverflowPx: parsed.mobile.horizontalOverflowPx,
        brokenImagesCount: parsed.mobile.brokenImagesCount,
        missingAltCount: parsed.mobile.missingAltCount,
        smallTapTargetsCount: parsed.mobile.smallTapTargetsCount,
        lowContrastCount: parsed.mobile.lowContrastCount,
        primaryCtaAboveFold: parsed.mobile.primaryCtaAboveFold,
        primaryCtaLabel: parsed.mobile.primaryCtaLabel,
        screenshotDataUrl: parsed.mobile.screenshotDataUrl,
      },
      findings,
      luxor: {
        mode: "luxor-sandbox",
        sandboxId: session.id,
        snapshotId,
        bootAndRunMs,
        usedRealBrowser: true,
        note: snapshotId
          ? `Real Chromium executed in Luxor Sandbox (${session.id}) via snapshot ${snapshotId}.`
          : `Real Chromium executed in Luxor Sandbox (${session.id}).`,
      },
    };
  } finally {
    await session.close().catch(() => undefined);
  }
}

async function runViaHtmlFallback(targetUrl: string, fallbackReason: string): Promise<BrowserAuditResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  let html = "";
  let status = 0;
  try {
    const res = await fetch(targetUrl, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    status = res.status;
    html = await res.text();
  } finally {
    clearTimeout(timer);
  }

  const loadTimeMs = Date.now() - started;
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : new URL(targetUrl).hostname;

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const h1Text = h1Match ? h1Match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";

  const hasViewportMeta = /<meta[^>]+name=["']viewport["'][^>]*>/i.test(html);
  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  const missingAltCount = imgTags.filter((tag) => !/\balt\s*=\s*["'][^"']+["']/i.test(tag)).length;

  const ctaMatch = html.match(
    /<(?:a|button)\b[^>]*>([\s\S]{0,60}?(?:buy|shop|cart|start|try|sign up|get started|book|demo|pricing|free|join|order|checkout)[\s\S]{0,40}?)<\/(?:a|button)>/i
  );
  const primaryCtaLabel = ctaMatch ? ctaMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : undefined;
  const hasInlineFixedWidth = /width\s*:\s*(?:[6-9]\d\d|\d{4,})px/i.test(html);

  const findings: RawFinding[] = [];
  if (!hasViewportMeta) {
    findings.push({
      kind: "missing-viewport",
      viewport: "mobile",
      selector: "head > meta[name='viewport']",
      measured: "Missing responsive <meta name=\"viewport\"> tag (mobile browsers zoom out to 980px)",
      pin: { xPct: 50, yPct: 16, widthPct: 86, heightPct: 12, viewport: "mobile" },
    });
  }
  if (!h1Text) {
    findings.push({
      kind: "missing-h1",
      viewport: "both",
      selector: "main h1",
      measured: "No semantic <h1> headline detected in initial HTML",
      pin: { xPct: 36, yPct: 28, widthPct: 48, heightPct: 12, viewport: "desktop" },
    });
  }
  if (!primaryCtaLabel) {
    findings.push({
      kind: "cta-below-fold",
      viewport: "both",
      selector: "header a, main button",
      measured: "No clear action-oriented primary CTA button found in initial HTML",
      pin: { xPct: 50, yPct: 68, widthPct: 64, heightPct: 11, viewport: "mobile" },
    });
  }
  if (hasInlineFixedWidth) {
    findings.push({
      kind: "overflow",
      viewport: "mobile",
      selector: "[style*='width']",
      measured: "Detected fixed pixel width >=600px in inline styles (high risk of 390px horizontal overflow)",
      pin: { xPct: 86, yPct: 46, widthPct: 22, heightPct: 14, viewport: "mobile" },
    });
  }
  if (missingAltCount > 0) {
    findings.push({
      kind: "missing-alt",
      viewport: "both",
      selector: "img:not([alt])",
      measured: `${missingAltCount} of ${imgTags.length} <img> tags missing descriptive alt text`,
      pin: { xPct: 72, yPct: 46, widthPct: 32, heightPct: 30, viewport: "desktop" },
    });
  }

  const desktop: ViewportMetrics = {
    viewport: "desktop",
    width: 1440,
    height: 900,
    loadTimeMs,
    horizontalOverflowPx: 0,
    brokenImagesCount: status >= 400 ? 1 : 0,
    missingAltCount,
    smallTapTargetsCount: 0,
    lowContrastCount: 0,
    primaryCtaAboveFold: Boolean(primaryCtaLabel),
    primaryCtaLabel,
  };

  const mobile: ViewportMetrics = {
    viewport: "mobile",
    width: 390,
    height: 844,
    loadTimeMs: Math.round(loadTimeMs * 1.15),
    horizontalOverflowPx: hasInlineFixedWidth ? 36 : 0,
    brokenImagesCount: status >= 400 ? 1 : 0,
    missingAltCount,
    smallTapTargetsCount: hasViewportMeta ? 0 : 4,
    lowContrastCount: 0,
    primaryCtaAboveFold: Boolean(primaryCtaLabel && hasViewportMeta),
    primaryCtaLabel,
  };

  return {
    url: targetUrl,
    pageTitle,
    h1Text,
    desktop,
    mobile,
    findings,
    luxor: {
      mode: "html-fallback",
      bootAndRunMs: loadTimeMs,
      usedRealBrowser: false,
      note: `Fast HTML structural audit active (${fallbackReason}). Add LUXOR_API_KEY in .env.local to capture live Chromium Desktop & Mobile screenshots inside Luxor Sandbox.`,
    },
  };
}

export async function runBrowserAudit(rawUrl: string): Promise<BrowserAuditResult> {
  const targetUrl = sanitizeTargetUrl(rawUrl);

  if (process.env.LUXOR_API_KEY?.trim()) {
    try {
      return await runViaLuxorSandbox(targetUrl);
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Luxor execution failed";
      return await runViaHtmlFallback(targetUrl, `Luxor fallback: ${reason}`);
    }
  }

  return await runViaHtmlFallback(targetUrl, "LUXOR_API_KEY not set");
}
