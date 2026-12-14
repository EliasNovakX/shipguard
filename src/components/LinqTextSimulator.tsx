"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Loader2, MessageSquare, RefreshCw, Send, ShieldCheck } from "lucide-react";
import type { AuditReport, RedactedTurn } from "@/lib/types";

interface LinqTextSimulatorProps {
  linqPhone?: string;
  onReportGenerated: (report: AuditReport) => void;
}

export function LinqTextSimulator({
  linqPhone,
  onReportGenerated,
}: LinqTextSimulatorProps) {
  const [message, setMessage] = useState("CHECK https://stripe.com");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<RedactedTurn[]>([]);
  const [loadingTurns, setLoadingTurns] = useState(true);

  const fetchTurns = async () => {
    setLoadingTurns(true);
    try {
      const res = await fetch("/api/turns", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { turns?: RedactedTurn[] };
        setTurns(data.turns || []);
      }
    } finally {
      setLoadingTurns(false);
    }
  };

  useEffect(() => {
    void fetchTurns();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim() }),
      });
      const data = (await res.json()) as {
        reply?: string;
        report?: AuditReport;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to reach /api/brain");
      }
      if (data.report) {
        onReportGenerated(data.report);
      }
      setMessage("");
      await fetchTurns();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setSending(false);
    }
  };

  const smsHref = linqPhone
    ? `sms:${linqPhone}?&body=${encodeURIComponent("START")}`
    : null;

  return (
    <section className="rounded-2xl border border-white/10 bg-[#0D0F14] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-sky-300">
            <MessageSquare className="h-3.5 w-3.5" />
            Linq · One Text Away Companion
          </div>
          <h2 className="mt-1 text-lg font-semibold text-zinc-100">
            Text any URL over iMessage — or test the live brain right here
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Founders don&apos;t stare at QA dashboards. Text a URL after every deploy and get a &lt;15s verdict.
            Below is our live <code className="text-zinc-300">POST /api/brain</code> tester + PII-redacted{" "}
            <code className="text-zinc-300">GET /api/turns</code> 5-turn mirror.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {smsHref ? (
            <a
              href={smsHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-sky-400"
            >
              Text START via iMessage
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 font-mono text-[11px] text-sky-200">
              SMS Sandbox · Web Brain Live
            </span>
          )}
          <button
            type="button"
            onClick={() => void fetchTurns()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingTurns ? "animate-spin" : ""}`} />
            Refresh Mirror
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Interactive Web Brain Input */}
        <form onSubmit={handleSend} className="space-y-3 lg:col-span-5">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            Test POST /api/brain (Desktop &amp; Android Judges)
          </label>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. CHECK https://linear.app or START"
            className="w-full resize-none rounded-xl border border-white/10 bg-[#08090C] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400/60 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {["START", "CHECK https://linear.app", "CHECK https://vercel.com"].map(
              (preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMessage(preset)}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-zinc-400 transition hover:border-white/20 hover:text-zinc-100"
                >
                  {preset}
                </button>
              )
            )}
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
          <button
            type="submit"
            disabled={sending || !message.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            {sending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running cloud browser &amp; Nebius synthesis...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Send to ShipGuard Brain
              </>
            )}
          </button>
        </form>

        {/* Live Redacted 5-Turn Mirror */}
        <div className="space-y-2.5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              Live Redacted 5-Turn Mirror (GET /api/turns)
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              Zero raw PII
            </span>
          </div>

          <div className="space-y-2.5">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className="rounded-xl border border-white/[0.08] bg-[#08090C] p-3 text-xs"
              >
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-zinc-500">
                  <span>
                    {turn.channel === "linq" ? "iMessage/SMS" : "Web Brain"} ·{" "}
                    {turn.senderRedacted}
                  </span>
                  <span className="tabular-nums">{turn.latencyMs}ms</span>
                </div>
                <div className="mb-1.5 flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-sky-500/20 px-3 py-1.5 text-sky-100">
                    {turn.userMessageRedacted}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="max-w-[90%] whitespace-pre-line rounded-2xl rounded-bl-sm border border-white/10 bg-white/[0.04] px-3 py-2 text-zinc-200">
                    {turn.assistantReply}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
