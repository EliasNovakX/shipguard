import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "shipguard",
      timestamp: new Date().toISOString(),
      integrations: {
        luxorSandbox: Boolean(process.env.LUXOR_API_KEY?.trim()),
        luxorSnapshot: Boolean(process.env.LUXOR_SNAPSHOT_ID?.trim()),
        nebiusTokenFactory: Boolean(process.env.NEBIUS_API_KEY?.trim()),
        nebiusModel: process.env.NEBIUS_MODEL_ID || "Qwen/Qwen2.5-VL-72B-Instruct",
        linqWebhook: Boolean(process.env.LINQ_WEBHOOK_SECRET?.trim()),
        linqPhoneConfigured: Boolean(process.env.NEXT_PUBLIC_LINQ_PHONE?.trim()),
      },
    },
    { status: 200 }
  );
}
