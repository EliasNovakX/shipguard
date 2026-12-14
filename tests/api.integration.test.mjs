import { describe, it } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";

describe("ShipGuard Live API Integration Tests", () => {
  it("GET /api/health returns 200 with service status", async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.status, "ok");
    assert.equal(json.service, "shipguard");
    assert.equal(typeof json.integrations.luxorSandbox, "boolean");
    assert.equal(typeof json.integrations.nebiusTokenFactory, "boolean");
  });

  it("GET / returns 200 with zero forced login wall and Merry Shipmas u.js telemetry", async () => {
    const res = await fetch(`${BASE}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /ShipGuard/);
    assert.match(html, /app\.merryshipmas\.com\/u\.js/);
  });

  it("POST /api/audit rejects localhost/SSRF URLs with 400", async () => {
    const res = await fetch(`${BASE}/api/audit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "http://127.0.0.1:3000" }),
    });
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.match(json.error, /public HTTPS URL/i);
  });

  it("POST /api/audit runs real audit and computes baselineDelta on 2nd run", async () => {
    const first = await fetch(`${BASE}/api/audit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://example.com" }),
    });
    assert.equal(first.status, 200);
    const j1 = await first.json();
    assert.ok(j1.report.id);
    assert.equal(j1.report.hostname, "example.com");
    assert.ok(j1.report.cursorFixPrompt.includes("VISUAL_DIFF.md"));

    const second = await fetch(`${BASE}/api/audit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://example.com" }),
    });
    assert.equal(second.status, 200);
    const j2 = await second.json();
    assert.ok(j2.report.baselineDelta, "Second audit of same URL should include baselineDelta");
    assert.equal(typeof j2.report.baselineDelta.scoreDelta, "number");
  });

  it("POST /api/brain handles START and redacts PII in GET /api/turns", async () => {
    const startRes = await fetch(`${BASE}/api/brain`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "START — reach me at +1 415-555-0199 or secret@demo.co",
        sender: "+14155550199",
      }),
    });
    assert.equal(startRes.status, 200);
    const startJson = await startRes.json();
    assert.match(startJson.reply, /ShipGuard/i);

    const turnsRes = await fetch(`${BASE}/api/turns`);
    assert.equal(turnsRes.status, 200);
    const turnsJson = await turnsRes.json();
    assert.ok(Array.isArray(turnsJson.turns));
    assert.ok(turnsJson.turns.length <= 5);

    const serialized = JSON.stringify(turnsJson.turns);
    assert.ok(!serialized.includes("415-555-0199"), "Raw phone must not appear in /api/turns");
    assert.ok(!serialized.includes("+14155550199"), "Raw sender must not appear in /api/turns");
    assert.ok(!serialized.includes("secret@demo.co"), "Raw email must not appear in /api/turns");
  });

  it("POST /api/linq/webhook handles inbound URL payload cleanly", async () => {
    const res = await fetch(`${BASE}/api/linq/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: {
          from: "+14155550123",
          text: "CHECK https://example.com",
        },
      }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true);
    assert.match(json.reply, /ShipGuard \d+\/100/);
  });
});
