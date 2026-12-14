import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { formatSmsVerdict, runFullVisualAudit } from "@/lib/audit-runner";
import { extractUrlFromMessage, redactPii, redactSenderHandle } from "@/lib/linq";
import { recordRedactedTurn } from "@/lib/store";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const started = Date.now();
  try {
    const body = (await request.json()) as { message?: string; sender?: string };
    const rawMessage = (body?.message || "").trim();
    const rawSender = (body?.sender || "web_tester").trim();

    if (!rawMessage) {
      return NextResponse.json({ error: "Missing `message`." }, { status: 400 });
    }

    const extractedUrl = extractUrlFromMessage(rawMessage);
    const origin = request.nextUrl.origin;

    if (!extractedUrl) {
      const reply =
        /^(START|HELP|HI)\b/i.test(rawMessage)
          ? "Welcome to ShipGuard! Text any live URL (e.g. `stripe.com` or your Shopify/SaaS landing page) and I'll inspect Desktop + Mobile in a cloud browser in ~10s and reply with visual/CRO issues + a 1-click Cursor fix prompt."
          : "ShipGuard is ready — send a live website URL (like `https://yourapp.com`) so I can run a Desktop + Mobile visual QA & conversion audit for you.";

      const latencyMs = Date.now() - started;
      recordRedactedTurn({
        id: `turn_${crypto.randomBytes(4).toString("hex")}`,
        timestamp: new Date().toISOString(),
        channel: "web-brain",
        senderRedacted: rawSender === "web_tester" ? "web_tester" : redactSenderHandle(rawSender),
        userMessageRedacted: redactPii(rawMessage).slice(0, 140),
        assistantReply: reply,
        latencyMs,
      });

      return NextResponse.json({ reply, latencyMs });
    }

    const report = await runFullVisualAudit(extractedUrl);
    const reply = formatSmsVerdict(report, origin);
    const latencyMs = Date.now() - started;

    recordRedactedTurn({
      id: `turn_${crypto.randomBytes(4).toString("hex")}`,
      timestamp: new Date().toISOString(),
      channel: "web-brain",
      senderRedacted: rawSender === "web_tester" ? "web_tester" : redactSenderHandle(rawSender),
      userMessageRedacted: redactPii(rawMessage).slice(0, 140),
      assistantReply: reply,
      auditedUrl: report.url,
      score: report.overallScore,
      latencyMs,
    });

    return NextResponse.json({ reply, report, latencyMs }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Brain request failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
