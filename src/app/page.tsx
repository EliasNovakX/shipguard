import { ShipGuardApp } from "@/components/ShipGuardApp";
import { createDemoReport } from "@/lib/demo-report";
import { getReportById } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string }>;
}) {
  const params = await searchParams;
  const saved = params.report ? getReportById(params.report) : undefined;
  const initialReport = saved || createDemoReport();
  const linqPhone = process.env.NEXT_PUBLIC_LINQ_PHONE?.trim() || undefined;

  return <ShipGuardApp initialReport={initialReport} linqPhone={linqPhone} />;
}
