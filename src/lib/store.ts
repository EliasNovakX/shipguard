import type { AuditReport, BaselineDelta, RedactedTurn } from "./types";

interface MemoryStore {
  reports: Map<string, AuditReport>;
  latestByHostPath: Map<string, AuditReport>;
  redactedTurns: RedactedTurn[];
}

const globalForStore = globalThis as unknown as {
  __shipguardStore?: MemoryStore;
};

function getStore(): MemoryStore {
  if (!globalForStore.__shipguardStore) {
    globalForStore.__shipguardStore = {
      reports: new Map(),
      latestByHostPath: new Map(),
      redactedTurns: [
        {
          id: "seed-turn-1",
          timestamp: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
          channel: "linq",
          senderRedacted: "u_8f2a...91c4",
          userMessageRedacted: "CHECK https://nordicbrew.shop",
          assistantReply:
            "ShipGuard 74/100 (Mobile 62) · Found 2 critical mobile issues: sticky banner clips Add-to-Cart on 390px + 28px horizontal overflow. Full visual report & Cursor fix contract ready on web.",
          auditedUrl: "https://nordicbrew.shop",
          score: 74,
          latencyMs: 6420,
        },
        {
          id: "seed-turn-2",
          timestamp: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
          channel: "web-brain",
          senderRedacted: "web_demo",
          userMessageRedacted: "WATCH https://nordicbrew.shop after fixing sticky CTA",
          assistantReply:
            "ShipGuard 93/100 (+19 pts vs baseline!) · Mobile Add-to-Cart is now unobstructed above the fold and horizontal overflow is 0px. Baseline updated.",
          auditedUrl: "https://nordicbrew.shop",
          score: 93,
          latencyMs: 5180,
        },
      ],
    };
  }
  return globalForStore.__shipguardStore;
}

export function normalizeUrlKey(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const cleanPath = parsed.pathname.replace(/\/+$/, "") || "/";
    return `${parsed.hostname.toLowerCase()}${cleanPath}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export function saveReportAndComputeDelta(report: AuditReport): AuditReport {
  const store = getStore();
  const key = normalizeUrlKey(report.url);
  const previous = store.latestByHostPath.get(key);

  let enriched = report;
  if (previous) {
    const prevTitles = new Set(previous.issues.map((i) => i.title));
    const currTitles = new Set(report.issues.map((i) => i.title));
    let resolved = 0;
    prevTitles.forEach((t) => {
      if (!currTitles.has(t)) resolved += 1;
    });

    const delta: BaselineDelta = {
      previousScore: previous.overallScore,
      scoreDelta: report.overallScore - previous.overallScore,
      previousAuditedAt: previous.auditedAt,
      resolvedIssuesCount: resolved,
    };
    enriched = { ...report, baselineDelta: delta };
  }

  store.reports.set(enriched.id, enriched);
  store.latestByHostPath.set(key, enriched);
  return enriched;
}

export function getReportById(id: string): AuditReport | undefined {
  return getStore().reports.get(id);
}

export function getRecentReports(limit = 6): AuditReport[] {
  return Array.from(getStore().reports.values())
    .sort((a, b) => (a.auditedAt < b.auditedAt ? 1 : -1))
    .slice(0, limit);
}

export function recordRedactedTurn(turn: RedactedTurn): void {
  const store = getStore();
  store.redactedTurns.unshift(turn);
  if (store.redactedTurns.length > 5) {
    store.redactedTurns.length = 5;
  }
}

export function getRedactedTurns(): RedactedTurn[] {
  return getStore().redactedTurns.slice(0, 5);
}
