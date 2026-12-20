import { NextResponse } from "next/server";
import { parseWorkloadDescription } from "@/lib/ai-parser";
import { parseWorkloadRequestSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const parsed = parseWorkloadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        message: parsed.error.issues[0]?.message || "Invalid description.",
      },
      { status: 400 }
    );
  }

  try {
    const result = await parseWorkloadDescription(parsed.data.prompt);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("[POST /api/parse-workload]", err);
    return NextResponse.json(
      { error: "Could not parse workload description." },
      { status: 500 }
    );
  }
}
