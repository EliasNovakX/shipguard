/**
 * Self-contained Node + Playwright probe executed inside a Luxor Sandbox microVM.
 * Captures Desktop (1440x900) and Mobile (390x844) screenshots plus deterministic
 * DOM/CSS conversion & WCAG metrics with normalized bounding-box pins.
 */
export const LUXOR_PLAYWRIGHT_PROBE_SCRIPT = String.raw`
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require("playwright");
} catch {
  playwright = require("/opt/shipguard/node_modules/playwright");
}

const targetUrl = process.argv[2];
if (!targetUrl) {
  console.error("Missing target URL");
  process.exit(1);
}

async function inspectViewport(browser, viewportName, width, height, isMobile) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile,
    hasTouch: isMobile,
    deviceScaleFactor: 1,
    userAgent: isMobile
      ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
      : "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();
  const started = Date.now();
  try {
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 12000 });
    await page.waitForTimeout(900);
  } catch (err) {
    // Proceed with whatever rendered so slow third-party scripts don't abort the audit
  }
  const loadTimeMs = Date.now() - started;

  const domData = await page.evaluate((vpName) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scrollWidth = Math.max(
      document.documentElement.scrollWidth,
      document.body ? document.body.scrollWidth : 0
    );
    const horizontalOverflowPx = Math.max(0, Math.round(scrollWidth - vw));

    const toSelector = (el) => {
      if (!el) return "body";
      if (el.id) return "#" + el.id;
      const cls = (el.className && typeof el.className === "string")
        ? el.className.trim().split(/\s+/).slice(0, 2).filter(Boolean).join(".")
        : "";
      return cls ? el.tagName.toLowerCase() + "." + cls : el.tagName.toLowerCase();
    };

    const toPin = (rect) => ({
      xPct: Math.max(4, Math.min(96, Math.round(((rect.left + rect.width / 2) / vw) * 100))),
      yPct: Math.max(4, Math.min(96, Math.round(((rect.top + rect.height / 2) / vh) * 100))),
      widthPct: Math.max(6, Math.min(92, Math.round((rect.width / vw) * 100))),
      heightPct: Math.max(4, Math.min(60, Math.round((rect.height / vh) * 100))),
      viewport: vpName,
    });

    const parseRgb = (str) => {
      const m = str && str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
    };

    const lum = (c) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };

    const contrast = (fg, bg) => {
      const l1 = lum(fg);
      const l2 = lum(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const effectiveBg = (el) => {
      let cur = el;
      while (cur && cur !== document.documentElement) {
        const bg = parseRgb(getComputedStyle(cur).backgroundColor);
        if (bg && bg.a > 0.2) return bg;
        cur = cur.parentElement;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };

    const findings = [];

    // 1. Horizontal overflow
    if (horizontalOverflowPx > 4) {
      let offender = document.body;
      let maxRight = vw;
      for (const el of Array.from(document.querySelectorAll("section, div, nav, header, img, table")).slice(0, 180)) {
        const r = el.getBoundingClientRect();
        if (r.right > maxRight + 4 && r.top < vh * 1.5 && r.width > 0) {
          maxRight = r.right;
          offender = el;
        }
      }
      const r = offender.getBoundingClientRect();
      findings.push({
        kind: "overflow",
        selector: toSelector(offender),
        measured: "scrollWidth " + scrollWidth + "px on " + vw + "px viewport (+" + horizontalOverflowPx + "px overflow)",
        pin: r.width > 0 && r.top < vh ? toPin({ left: vw - 60, top: Math.max(40, r.top), width: 60, height: Math.min(100, Math.max(40, r.height)) }) : { xPct: 90, yPct: 45, widthPct: 16, heightPct: 12, viewport: vpName },
      });
    }

    // 2. Images & broken media
    const imgs = Array.from(document.querySelectorAll("img"));
    let brokenImagesCount = 0;
    let missingAltCount = 0;
    for (const img of imgs) {
      const r = img.getBoundingClientRect();
      const visible = r.width > 0 && r.height > 0;
      if (img.complete && img.naturalWidth === 0) {
        brokenImagesCount++;
        if (brokenImagesCount === 1 && visible && r.top < vh) {
          findings.push({
            kind: "broken-image",
            selector: toSelector(img),
            measured: "naturalWidth === 0 (" + (img.getAttribute("src") || "empty src").slice(0, 60) + ")",
            pin: toPin(r),
          });
        }
      }
      if (!img.hasAttribute("alt") || !img.getAttribute("alt")?.trim()) {
        missingAltCount++;
      }
    }

    // 3. Tap targets & Primary CTA above fold
    const clickables = Array.from(document.querySelectorAll("a, button, [role='button'], input[type='submit']"));
    let smallTapTargetsCount = 0;
    let primaryCta = null;
    let primaryCtaAboveFold = false;
    let primaryCtaLabel = "";
    let firstSmallPin = null;
    let firstSmallSel = "";

    const ctaRegex = /(buy|shop|cart|start|try|sign up|get started|book|demo|pricing|free|join|order|checkout|download)/i;

    for (const el of clickables.slice(0, 120)) {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      const text = (el.textContent || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ");
      if (vpName === "mobile" && r.top >= 0 && r.top < vh && (r.width < 44 || r.height < 44)) {
        smallTapTargetsCount++;
        if (!firstSmallPin) {
          firstSmallPin = toPin(r);
          firstSmallSel = toSelector(el);
        }
      }
      if (!primaryCta && text.length >= 2 && text.length <= 42 && ctaRegex.test(text)) {
        primaryCta = el;
        primaryCtaLabel = text;
        primaryCtaAboveFold = r.top >= 0 && r.bottom <= vh + 20;
        if (!primaryCtaAboveFold) {
          findings.push({
            kind: "cta-below-fold",
            selector: toSelector(el),
            measured: 'Primary CTA "' + text + '" sits at y=' + Math.round(r.top) + "px (below " + vh + "px fold)",
            pin: { xPct: 50, yPct: 86, widthPct: 72, heightPct: 10, viewport: vpName },
          });
        }
      }
    }

    if (smallTapTargetsCount > 0 && firstSmallPin) {
      findings.push({
        kind: "small-tap-targets",
        selector: firstSmallSel,
        measured: smallTapTargetsCount + " interactive targets smaller than 44x44px above the fold",
        pin: firstSmallPin,
      });
    }

    // 4. Contrast check on visible headings/paragraphs/buttons above fold
    let lowContrastCount = 0;
    let worstContrast = null;
    const textEls = Array.from(document.querySelectorAll("h1, h2, h3, p, a, button, span")).slice(0, 140);
    for (const el of textEls) {
      const r = el.getBoundingClientRect();
      if (r.width < 12 || r.height < 10 || r.top < 0 || r.top > vh) continue;
      const txt = (el.textContent || "").trim();
      if (!txt || txt.length > 240) continue;
      const st = getComputedStyle(el);
      if (st.visibility === "hidden" || parseFloat(st.opacity) < 0.2) continue;
      const fg = parseRgb(st.color);
      if (!fg || fg.a < 0.3) continue;
      const bg = effectiveBg(el);
      const ratio = contrast(fg, bg);
      const fontSize = parseFloat(st.fontSize) || 16;
      const minReq = fontSize >= 18.66 ? 3.0 : 4.5;
      if (ratio < minReq) {
        lowContrastCount++;
        if (!worstContrast || ratio < worstContrast.ratio) {
          worstContrast = {
            ratio: Math.round(ratio * 10) / 10,
            selector: toSelector(el),
            color: st.color,
            pin: toPin(r),
          };
        }
      }
    }

    if (worstContrast) {
      findings.push({
        kind: "low-contrast",
        selector: worstContrast.selector,
        measured: "Contrast " + worstContrast.ratio + ":1 (" + worstContrast.color + "), " + lowContrastCount + " low-contrast nodes",
        pin: worstContrast.pin,
      });
    }

    const h1 = document.querySelector("h1");
    const h1Text = h1 ? (h1.textContent || "").trim().slice(0, 120) : "";

    return {
      title: document.title || "",
      h1Text,
      horizontalOverflowPx,
      brokenImagesCount,
      missingAltCount,
      smallTapTargetsCount,
      lowContrastCount,
      primaryCtaAboveFold,
      primaryCtaLabel,
      findings,
    };
  }, viewportName);

  const shotBuf = await page.screenshot({ type: "jpeg", quality: 68, fullPage: false });
  const screenshotDataUrl = "data:image/jpeg;base64," + shotBuf.toString("base64");
  await context.close();

  return {
    viewport: viewportName,
    width,
    height,
    loadTimeMs,
    ...domData,
    screenshotDataUrl,
  };
}

const browser = await playwright.chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});

try {
  const desktop = await inspectViewport(browser, "desktop", 1440, 900, false);
  const mobile = await inspectViewport(browser, "mobile", 390, 844, true);
  console.log(JSON.stringify({ ok: true, desktop, mobile }));
} finally {
  await browser.close();
}
`;
