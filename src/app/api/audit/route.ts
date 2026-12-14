import { NextRequest, NextResponse } from "next/server";
import { runFullVisualAudit } from "@/lib/audit-runner";
import { createDemoReport } from "@/lib/demo-report";
import { getRecentReports, getReportById } from "@/lib/store";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (id) {
    if (id === "demo-nordicbrew") {
      return NextResponse.json({ report: createDemoReport() });
    }
    const found = getReportById(id);
    if (!found) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    return NextResponse.json({ report: found });
  }

  return NextResponse.json({
    demo: createDemoReport(),
    recent: getRecentReports(6),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { url?: string };
    if (!body?.url || typeof body.url !== "string") {
      return NextResponse.json({ error: "Missing `url` in request body." }, { status: 400 });
    }

    const report = await runFullVisualAudit(body.url);
    return NextResponse.json({ report }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to run audit";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
