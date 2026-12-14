"use client";

import { Cpu } from "lucide-react";
import type { NebiusRuntimeMetrics } from "@/lib/types";

export function NebiusModelBadge({ metrics }: { metrics: NebiusRuntimeMetrics }) {
  const shortModel = metrics.model.includes("/")
    ? metrics.model.split("/").slice(-1)[0]
    : metrics.model;

  return (
    <div
      data-testid="nebius-model-badge"
      title={`Nebius Token Factory · ${metrics.model} (${metrics.endpoint})`}
      className="inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-200 tabular-nums"
    >
      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            metrics.live ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-amber-400"
          }`}
        />
        <Cpu className="h-3 w-3" />
        Nebius
      </span>
      <span className="text-white/30">|</span>
      <span className="text-zinc-100">{shortModel}</span>
      <span className="text-white/30">|</span>
      <span>{metrics.latencyMs} ms</span>
      <span className="text-white/30">|</span>
      <span>
        {metrics.tokensPerSec > 0 ? `${metrics.tokensPerSec} tok/s` : "fallback"}
      </span>
    </div>
  );
}
