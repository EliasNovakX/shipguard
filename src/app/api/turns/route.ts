import { NextResponse } from "next/server";
import { getRedactedTurns } from "@/lib/store";

export async function GET() {
  return NextResponse.json(
    {
      turns: getRedactedTurns(),
      privacyNote: "Redacted 5-turn mirror. Phone numbers and emails are stripped before storage.",
    },
    { status: 200 }
  );
}
