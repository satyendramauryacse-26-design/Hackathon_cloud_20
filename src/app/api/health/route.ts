import { NextResponse } from "next/server";
import { PROBLEM_META } from "@/config/cloudwise.config";

export const dynamic = "force-dynamic";

/**
 * Mandatory GET /health endpoint (also rewritten from /health in next.config.ts).
 * Returns: { "roll_no": "...", "problem": 2, "commit": "..." }
 */
export async function GET() {
  const rollNo = process.env.ROLL_NO?.trim() || "UNSET_ROLL_NO";
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
    process.env.RENDER_GIT_COMMIT?.slice(0, 7) ||
    process.env.GITHUB_SHA?.slice(0, 7) ||
    process.env.GIT_COMMIT_SHA?.slice(0, 7) ||
    process.env.NEXT_PUBLIC_BUILD_COMMIT ||
    "dev-local";

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: PROBLEM_META.problemNumber,
      commit,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
