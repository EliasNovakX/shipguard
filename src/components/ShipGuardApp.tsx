"use client";

import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Radar,
  Shield,
  Sparkles,
} from "lucide-react";
import type { AuditReport } from "@/lib/types";
import { AuditReportView } from "./AuditReportView";
import { LinqTextSimulator } from "./LinqTextSimulator";

interface ShipGuardAppProps {
  initialReport: AuditReport;
  linqPhone?: string;
}

const QUICK_PRESETS = [
  { label: "stripe.com", url: "https://stripe.com" },
  { label: "linear.app", url: "https://linear.app" },
  { label: "merryshipmas.com", url: "https://merryshipmas.com" },
];

export function ShipGuardApp({ initialReport, linqPhone }: ShipGuardAppProps) {
  const [urlInput, setUrlInput] = useState("");
  const [report, setReport] = useState<AuditReport>(initialReport);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watchEmail, setWatchEmail] = useState("");
  const [watchJoined, setWatchJoined] = useState(false);

  const runAudit = async (targetUrl: string) => {
    const clean = targetUrl.trim();
    if (!clean || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean }),
      });
      const data = (await res.json()) as { report?: AuditReport; error?: string };
      if (!res.ok || !data.report) {
        throw new Error(data.error || "Audit failed");
      }
      setReport(data.report);
      setUrlInput(data.report.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not inspect that URL");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAudit(urlInput);
  };

  const smsHref = linqPhone
    ? `sms:${linqPhone}?&body=${encodeURIComponent("START")}`
    : "#linq-companion";

  return (
    <div className="min-h-screen">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#08090C]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-white">
                  ShipGuard
                </span>
                <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  v0.1 · Merry Shipmas
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="#linq-companion"
              className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10 sm:inline-flex"
            >
              <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
              Text Sentinel
            </a>
            <a
              href={linqPhone ? smsHref : "#audit-stage"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
            >
              {linqPhone ? "Text START" : "Run Live Audit"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero + Zero-Login URL Auditor + Above-the-Fold Linq CTA */}
        <section
          id="audit-stage"
          className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0D0F14] p-6 sm:p-10"
        >
          <div className="sg-grid-bg pointer-events-none absolute inset-0 opacity-60" />

          <div className="relative mx-auto max-w-3xl text-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 font-mono text-[11px] text-zinc-300">
              <Sparkles className="h-3 w-3 text-emerald-400" />
              <span>Real Chromium in Luxor Sandbox</span>
              <span className="text-white/25">·</span>
              <span>Nebius Open Vision</span>
              <span className="text-white/25">·</span>
              <span>Linq iMessage Sentinel</span>
            </div>

            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              Catch conversion-killing UI bugs before your customers do.
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Paste any live Shopify store or SaaS URL — or text it over iMessage. ShipGuard boots a
              real cloud browser across Desktop &amp; iPhone, pins layout &amp; WCAG regressions,
              and outputs a 1-click <code className="text-zinc-200">VISUAL_DIFF.md</code> fix
              contract for Cursor.
            </p>

            {/* Primary URL Form — Zero Login Wall */}
            <form
              onSubmit={handleSubmit}
              className="mx-auto mt-7 flex max-w-2xl flex-col gap-2.5 sm:flex-row"
            >
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://yourstore.com or https://yourapp.vercel.app"
                aria-label="Website URL to audit"
                className="h-12 flex-1 rounded-xl border border-white/15 bg-[#08090C] px-4 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !urlInput.trim()}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-6 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Auditing...
                  </>
                ) : (
                  <>
                    Inspect Live URL
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {error && (
              <p className="mt-3 text-xs font-medium text-rose-400">{error}</p>
            )}

            {/* Quick Presets + One-Tap Linq SMS Above the Fold */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="font-mono text-[11px] text-zinc-500">Try instant audit:</span>
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setUrlInput(preset.url);
                    void runAudit(preset.url);
                  }}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-emerald-400/40 hover:text-white disabled:opacity-50"
                >
                  {preset.label}
                </button>
              ))}
              {linqPhone && (
                <a
                  href={`sms:${linqPhone}?&body=${encodeURIComponent("START")}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 font-mono text-[11px] text-sky-200 transition hover:bg-sky-500/25"
                >
                  <MessageSquare className="h-3 w-3" />
                  Text START to {linqPhone}
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Interactive Visual QA Report */}
        <AuditReportView
          report={report}
          onReaudit={(url) => void runAudit(url)}
          reloading={loading}
        />

        {/* Linq Companion + Live /api/brain + /api/turns Mirror */}
        <div id="linq-companion">
          <LinqTextSimulator
            linqPhone={linqPhone}
            onReportGenerated={(newReport) => setReport(newReport)}
          />
        </div>

        {/* Continuous Sentinel — Post-Hackathon B2B SaaS Tiers */}
        <section className="rounded-2xl border border-white/10 bg-[#0D0F14] p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                <Radar className="h-3.5 w-3.5" />
                Beyond One-Time Audits · Continuous Visual Sentinel
              </div>
              <h2 className="mt-1.5 text-xl font-semibold text-white">
                Never ship a broken mobile checkout or silent UI regression again
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
                Connect your Shopify storefront or GitHub/Vercel deploy hook. ShipGuard watches your
                baseline 24/7 and texts you the second a theme edit, third-party app, or AI PR breaks
                mobile conversion.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                name: "Instant Check",
                price: "$0",
                cadence: "forever",
                desc: "Zero-login Desktop + Mobile visual audit & Cursor fix contract for builders.",
                features: [
                  "Unlimited public URL checks",
                  "Real Luxor Chromium screenshots",
                  "Copyable VISUAL_DIFF.md",
                ],
                highlight: false,
              },
              {
                name: "Indie & SaaS Sentinel",
                price: "$29",
                cadence: "/month",
                desc: "Continuous post-deploy UI regression & WCAG watch for fast-shipping teams.",
                features: [
                  "Up to 15 monitored URLs",
                  "Instant SMS/iMessage & Slack alerts",
                  "Before/after baseline diff history",
                ],
                highlight: true,
              },
              {
                name: "Shopify & Agency Guard",
                price: "$99",
                cadence: "/month",
                desc: "Multi-storefront checkout, PDP & theme-update protection for DTC brands.",
                features: [
                  "Homepage, PDP, Cart & Checkout flows",
                  "WCAG 2.2 accessibility compliance logs",
                  "Client-ready white-label QA reports",
                ],
                highlight: false,
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  tier.highlight
                    ? "border-emerald-400/40 bg-emerald-500/[0.06]"
                    : "border-white/10 bg-[#08090C]"
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-sm font-semibold text-white">{tier.name}</h3>
                    <div className="font-mono tabular-nums">
                      <span className="text-xl font-bold text-white">{tier.price}</span>
                      <span className="ml-1 text-xs text-zinc-400">{tier.cadence}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">{tier.desc}</p>
                  <ul className="mt-4 space-y-2 text-xs text-zinc-300">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (watchEmail.trim()) {
                setWatchJoined(true);
                setWatchEmail("");
              }
            }}
            className="mt-6 flex flex-col items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#08090C] p-4 sm:flex-row"
          >
            <div className="text-xs text-zinc-300">
              <strong className="text-white">Early Sentinel Access:</strong> Lock in 50% off for
              Shopify &amp; SaaS continuous monitoring after Merry Shipmas.
            </div>
            {watchJoined ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                You&apos;re on the early-access list!
              </span>
            ) : (
              <div className="flex w-full gap-2 sm:w-auto">
                <input
                  type="email"
                  required
                  value={watchEmail}
                  onChange={(e) => setWatchEmail(e.target.value)}
                  placeholder="founder@yourstore.com"
                  className="h-9 flex-1 rounded-lg border border-white/10 bg-[#0D0F14] px-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none sm:w-56"
                />
                <button
                  type="submit"
                  className="h-9 shrink-0 rounded-lg bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-950 transition hover:bg-white"
                >
                  Request Sentinel
                </button>
              </div>
            )}
          </form>
        </section>
      </main>

      <footer className="border-t border-white/[0.07] py-6 text-center font-mono text-[11px] text-zinc-500">
        Built for Merry Shipmas 2026 · Powered by Luxor Agent Cloud, Nebius Token Factory &amp; Linq
      </footer>
    </div>
  );
}
