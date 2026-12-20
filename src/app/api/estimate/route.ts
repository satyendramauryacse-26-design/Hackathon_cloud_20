import { NextResponse } from "next/server";
import { estimateWorkload } from "@/lib/calculator";
import { workloadInputSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/**
 * Mandatory REST API: POST /api/estimate
 * Accepts workload JSON, validates with Zod, returns complete cost breakdown,
 * elasticity simulation, recommendation, mixed-plan optimum, and break-even data.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid JSON payload",
        message: "Request body must be valid JSON matching the workload schema.",
      },
      { status: 400 }
    );
  }

  const parsed = workloadInputSchema.safeParse(body);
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
    const estimate = estimateWorkload(parsed.data);
    return NextResponse.json(estimate, { status: 200 });
  } catch (err) {
    console.error("[POST /api/estimate]", err);
    return NextResponse.json(
      {
        error: "Estimation failed",
        message:
          err instanceof Error ? err.message : "Unexpected calculation error.",
      },
      { status: 500 }
    );
  }
}
