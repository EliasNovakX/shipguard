import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  extractUrlFromMessage,
  hashPersonId,
  redactPii,
  verifyLinqStandardWebhook,
} from "../src/lib/linq.ts";
import { sanitizeTargetUrl } from "../src/lib/luxor.ts";
import { buildVisualDiffPrompt } from "../src/lib/prompt-builder.ts";
import {
  getRedactedTurns,
  recordRedactedTurn,
  saveReportAndComputeDelta,
} from "../src/lib/store.ts";
import { createDemoReport } from "../src/lib/demo-report.ts";

describe("Linq PII redaction & URL extraction", () => {
  it("strips phone numbers and emails completely", () => {
    const raw = "Call me at +1 (415) 555-0199 or mail founder@acme.shop about https://acme.shop";
    const clean = redactPii(raw);
    assert.ok(!clean.includes("415"), "Phone number should be redacted");
    assert.ok(!clean.includes("founder@acme.shop"), "Email should be redacted");
    assert.ok(clean.includes("https://acme.shop"), "Target URL should remain intact");
  });

  it("hashes sender IDs deterministically as u_<24 hex>", () => {
    const h1 = hashPersonId("+14155550199");
    const h2 = hashPersonId("+14155550199");
    assert.equal(h1, h2);
    assert.match(h1, /^u_[0-9a-f]{24}$/);
  });

  it("extracts URLs from both full URLs and bare domains without matching emails", () => {
    assert.equal(extractUrlFromMessage("CHECK https://stripe.com/pricing!"), "https://stripe.com/pricing");
    assert.equal(extractUrlFromMessage("please audit linear.app."), "https://linear.app");
    assert.equal(extractUrlFromMessage("START"), null);
    assert.equal(extractUrlFromMessage("START — email me at secret@demo.co"), null);
  });
});

describe("Linq Standard Webhooks (whsec_) 300s replay guard", () => {
  const secretRaw = crypto.randomBytes(24).toString("base64");
  const secret = `whsec_${secretRaw}`;

  function sign(webhookId: string, ts: string, rawBody: string) {
    const key = Buffer.from(secretRaw, "base64");
    const sig = crypto
      .createHmac("sha256", key)
      .update(`${webhookId}.${ts}.${rawBody}`)
      .digest("base64");
    return `v1,${sig}`;
  }

  it("accepts a valid signature within 300s", () => {
    const id = "msg_123";
    const ts = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ text: "CHECK https://stripe.com" });
    const res = verifyLinqStandardWebhook({
      rawBody: body,
      webhookId: id,
      webhookTimestamp: ts,
      webhookSignature: sign(id, ts, body),
      secret,
    });
    assert.equal(res.ok, true);
  });

  it("rejects tampered signature", () => {
    const id = "msg_123";
    const ts = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ text: "CHECK https://stripe.com" });
    const res = verifyLinqStandardWebhook({
      rawBody: body,
      webhookId: id,
      webhookTimestamp: ts,
      webhookSignature: "v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
      secret,
    });
    assert.equal(res.ok, false);
  });

  it("rejects expired timestamps outside 300s replay window", () => {
    const id = "msg_old";
    const ts = String(Math.floor(Date.now() / 1000) - 450);
    const body = JSON.stringify({ text: "START" });
    const res = verifyLinqStandardWebhook({
      rawBody: body,
      webhookId: id,
      webhookTimestamp: ts,
      webhookSignature: sign(id, ts, body),
      secret,
    });
    assert.equal(res.ok, false);
    assert.match(res.reason || "", /300s/);
  });
});

describe("URL SSRF sanitization", () => {
  it("normalizes bare domains to https://", () => {
    assert.equal(sanitizeTargetUrl("merryshipmas.com"), "https://merryshipmas.com/");
  });

  it("blocks localhost and private RFC1918 addresses", () => {
    assert.throws(() => sanitizeTargetUrl("http://localhost:3000"), /public HTTPS URL/i);
    assert.throws(() => sanitizeTargetUrl("http://127.0.0.1/admin"), /public HTTPS URL/i);
    assert.throws(() => sanitizeTargetUrl("http://192.168.1.1"), /public HTTPS URL/i);
    assert.throws(() => sanitizeTargetUrl("file:///etc/passwd"), /Only http/i);
  });
});

describe("Store baseline delta & 5-turn ring buffer", () => {
  it("computes score delta and resolved issue count on repeat audit", () => {
    const base = createDemoReport();
    const first = {
      ...base,
      id: "unit-first",
      url: "https://unit-test-store.example",
      overallScore: 70,
      baselineDelta: undefined,
      isDemo: false,
    };
    const saved1 = saveReportAndComputeDelta(first);
    assert.equal(saved1.baselineDelta, undefined);

    const second = {
      ...first,
      id: "unit-second",
      overallScore: 88,
      issues: first.issues.slice(2),
    };
    const saved2 = saveReportAndComputeDelta(second);
    assert.ok(saved2.baselineDelta);
    assert.equal(saved2.baselineDelta.previousScore, 70);
    assert.equal(saved2.baselineDelta.scoreDelta, 18);
    assert.equal(saved2.baselineDelta.resolvedIssuesCount, 2);
  });

  it("caps redacted turns mirror strictly at 5 entries", () => {
    for (let i = 0; i < 8; i++) {
      recordRedactedTurn({
        id: `ring-${i}`,
        timestamp: new Date().toISOString(),
        channel: "web-brain",
        senderRedacted: `u_test_${i}`,
        userMessageRedacted: `CHECK https://example.com/${i}`,
        assistantReply: `Score 90/100`,
        latencyMs: 100,
      });
    }
    const turns = getRedactedTurns();
    assert.equal(turns.length, 5);
    assert.equal(turns[0].id, "ring-7");
  });
});

describe("VISUAL_DIFF.md Cursor prompt builder", () => {
  it("generates structured markdown with critical and warning sections", () => {
    const demo = createDemoReport();
    const md = buildVisualDiffPrompt({
      url: demo.url,
      pageTitle: demo.pageTitle,
      overallScore: demo.overallScore,
      desktop: demo.desktop,
      mobile: demo.mobile,
      issues: demo.issues,
    });
    assert.match(md, /# VISUAL_DIFF\.md/);
    assert.match(md, /## Critical Conversion & Layout Blockers/);
    assert.match(md, /```css/);
  });
});
