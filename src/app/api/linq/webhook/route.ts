import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { formatSmsVerdict, runFullVisualAudit } from "@/lib/audit-runner";
import {
  extractUrlFromMessage,
  pingMerryShipmasUserTelemetry,
  redactPii,
  redactSenderHandle,
  verifyLinqStandardWebhook,
} from "@/lib/linq";
import { recordRedactedTurn } from "@/lib/store";

export const maxDuration = 60;

interface LinqWebhookPayload {
  event_type?: string;
  data?: {
    from?: string;
    sender?: string;
    chat_id?: string;
    text?: string;
    body?: string;
    message?: { text?: string; body?: string; from?: string };
  };
  from?: string;
  text?: string;
  body?: string;
}

export async function POST(request: NextRequest) {
  const started = Date.now();
  const rawBody = await request.text();
  const secret = process.env.LINQ_WEBHOOK_SECRET?.trim();

  if (secret) {
    const verification = verifyLinqStandardWebhook({
      rawBody,
      webhookId: request.headers.get("webhook-id"),
      webhookTimestamp: request.headers.get("webhook-timestamp"),
      webhookSignature: request.headers.get("webhook-signature"),
      secret,
    });
    if (!verification.ok) {
      return NextResponse.json({ error: verification.reason }, { status: 401 });
    }
  }

  let payload: LinqWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as LinqWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const rawSender =
    payload.data?.from ||
    payload.data?.sender ||
    payload.data?.message?.from ||
    payload.from ||
    "anonymous_sms";
  const rawText = (
    payload.data?.text ||
    payload.data?.body ||
    payload.data?.message?.text ||
    payload.data?.message?.body ||
    payload.text ||
    payload.body ||
    ""
  ).trim();

  if (!rawText) {
    return NextResponse.json({ ok: true, ignored: "No text body" }, { status: 200 });
  }

  // Server-side Merry Shipmas telemetry for verified inbound Linq users
  void pingMerryShipmasUserTelemetry(rawSender);

  const extractedUrl = extractUrlFromMessage(rawText);
  const origin = request.nextUrl.origin;

  let reply: string;
  let auditedUrl: string | undefined;
  let score: number | undefined;

  if (!extractedUrl) {
    reply =
      "ShipGuard is live! Text any website URL (e.g. `https://yourstore.com`) and I'll inspect Desktop + Mobile in a cloud browser and send back visual/CRO bugs + a Cursor fix prompt.";
  } else {
    try {
      const report = await runFullVisualAudit(extractedUrl);
      reply = formatSmsVerdict(report, origin);
      auditedUrl = report.url;
      score = report.overallScore;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not reach that URL";
      reply = `ShipGuard couldn't audit ${extractedUrl}: ${msg}. Please make sure it's a public HTTPS URL.`;
    }
  }

  const latencyMs = Date.now() - started;

  recordRedactedTurn({
    id: `linq_${crypto.randomBytes(4).toString("hex")}`,
    timestamp: new Date().toISOString(),
    channel: "linq",
    senderRedacted: redactSenderHandle(rawSender),
    userMessageRedacted: redactPii(rawText).slice(0, 140),
    assistantReply: reply,
    auditedUrl,
    score,
    latencyMs,
  });

  // Optional outbound send via Linq Partner API when LINQ_API_KEY + chat_id are present
  const linqApiKey = process.env.LINQ_API_KEY?.trim();
  const chatId = payload.data?.chat_id;
  if (linqApiKey && chatId) {
    await fetch(`https://api.linqapp.com/api/partner/v3/chats/${encodeURIComponent(chatId)}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${linqApiKey}`,
      },
      body: JSON.stringify({
        message: {
          parts: [{ type: "text", value: reply }],
        },
      }),
    }).catch(() => undefined);
  }

  return NextResponse.json({ ok: true, reply, latencyMs }, { status: 200 });
}
