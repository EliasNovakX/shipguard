import crypto from "node:crypto";

/**
 * Redacts phone numbers, emails, and long numeric identifiers so GET /api/turns
 * never exposes raw PII (Linq Playbook requirement).
 */
export function redactPii(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, "[redacted-phone]")
    .trim();
}

export function hashPersonId(rawSender: string): string {
  const secret = process.env.MS_INGEST_KEY?.trim() || "shipguard-local-salt";
  const digest = crypto
    .createHmac("sha256", secret)
    .update(rawSender.trim().toLowerCase())
    .digest("hex")
    .slice(0, 24);
  return `u_${digest}`;
}

export function redactSenderHandle(rawSender: string): string {
  const hashed = hashPersonId(rawSender);
  return `${hashed.slice(0, 6)}...${hashed.slice(-4)}`;
}

/**
 * Verifies Standard Webhooks signature (`whsec_...`) with a 300-second replay guard.
 * Spec: https://github.com/standard-webhooks/standard-webhooks
 */
export function verifyLinqStandardWebhook(params: {
  rawBody: string;
  webhookId: string | null;
  webhookTimestamp: string | null;
  webhookSignature: string | null;
  secret: string;
}): { ok: boolean; reason?: string } {
  const { rawBody, webhookId, webhookTimestamp, webhookSignature, secret } = params;
  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    return { ok: false, reason: "Missing Standard Webhooks headers" };
  }

  const tsNum = Number(webhookTimestamp);
  if (!Number.isFinite(tsNum)) {
    return { ok: false, reason: "Invalid webhook-timestamp" };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) {
    return { ok: false, reason: "Timestamp outside 300s replay window" };
  }

  const secretBytes = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice("whsec_".length), "base64")
    : Buffer.from(secret, "utf8");

  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secretBytes)
    .update(signedContent)
    .digest("base64");

  const signatures = webhookSignature
    .split(/\s+/)
    .map((part) => (part.includes(",") ? part.split(",")[1] : part))
    .filter(Boolean);

  for (const sig of signatures) {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { ok: true };
    }
  }

  return { ok: false, reason: "Signature mismatch" };
}

/**
 * Extracts the first URL or domain-like token from an SMS/iMessage turn,
 * ignoring email addresses so `user@company.co` is never mistaken for a website URL.
 */
export function extractUrlFromMessage(message: string): string | null {
  const withoutEmails = message.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ");
  const fullUrl = withoutEmails.match(/https?:\/\/[^\s<>()]+/i);
  if (fullUrl) return fullUrl[0].replace(/[.,!?;:]+$/, "");

  const domain = withoutEmails.match(
    /\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|io|ai|dev|app|shop|co|org|net|design|xyz|store|tech)(?:\/[^\s<>()]*)?)\b/i
  );
  if (domain) return `https://${domain[1].replace(/[.,!?;:]+$/, "")}`;

  return null;
}

/**
 * Server-side Merry Shipmas real-user telemetry ping (Linq Playbook requirement).
 * Only called for verified real inbound messages when MS_INGEST_KEY is configured.
 */
export async function pingMerryShipmasUserTelemetry(rawSender: string): Promise<void> {
  const ingestKey = process.env.MS_INGEST_KEY?.trim();
  const projectSlug = process.env.NEXT_PUBLIC_MS_PROJECT_SLUG?.trim();
  if (!ingestKey || !projectSlug) return;

  const hashedPersonId = hashPersonId(rawSender);
  const payload = JSON.stringify({
    project: projectSlug,
    channel: "linq",
    hashed_person_id: hashedPersonId,
    ts: new Date().toISOString(),
  });

  const signature = crypto
    .createHmac("sha256", ingestKey)
    .update(payload)
    .digest("hex");

  await fetch("https://app.merryshipmas.com/api/v1/public/users", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-MS-Ingest-Key": ingestKey,
      "X-MS-Signature": signature,
    },
    body: payload,
  }).catch(() => undefined);
}
