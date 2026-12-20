import { NextResponse } from "next/server";
import { saveScenarioSchema } from "@/lib/schemas";
import {
  listScenarios,
  saveScenario,
  StorageNotConfiguredError,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await listScenarios();
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof StorageNotConfiguredError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[GET /api/scenarios]", err);
    return NextResponse.json(
      { error: "Failed to load scenarios" },
      { status: 500 }
    );
  }
}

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

  const parsed = saveScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join(".") || "root",
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  try {
    const saved = await saveScenario(parsed.data);
    return NextResponse.json(
      {
        id: saved.id,
        shareUrl: `/scenario/${saved.id}`,
        scenario: saved,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof StorageNotConfiguredError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[POST /api/scenarios]", err);
    return NextResponse.json(
      { error: "Failed to save scenario" },
      { status: 500 }
    );
  }
}
