import { NextResponse } from "next/server";
import {
  deleteScenario,
  getScenarioById,
  StorageNotConfiguredError,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{3,24}$/;

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!SAFE_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid scenario ID" }, { status: 400 });
  }

  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json(
        { error: "Scenario not found", id },
        { status: 404 }
      );
    }
    return NextResponse.json(scenario, { status: 200 });
  } catch (err) {
    if (err instanceof StorageNotConfiguredError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[GET /api/scenarios/[id]]", err);
    return NextResponse.json(
      { error: "Failed to load scenario" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!SAFE_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid scenario ID" }, { status: 400 });
  }

  try {
    const deleted = await deleteScenario(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Scenario not found", id },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    if (err instanceof StorageNotConfiguredError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[DELETE /api/scenarios/[id]]", err);
    return NextResponse.json(
      { error: "Failed to delete scenario" },
      { status: 500 }
    );
  }
}
