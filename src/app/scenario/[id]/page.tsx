import React from "react";
import { notFound } from "next/navigation";
import { ScenarioDetailClient } from "@/components/ScenarioDetailClient";
import { getScenarioById, StorageNotConfiguredError } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ScenarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let scenario = null;
  try {
    scenario = await getScenarioById(id);
  } catch (err) {
    if (err instanceof StorageNotConfiguredError) {
      return (
        <div className="cw-card p-8 max-w-xl mx-auto text-center space-y-2">
          <h1 className="font-display font-bold text-xl text-[var(--cw-ink)]">
            Database Not Configured
          </h1>
          <p className="text-sm text-[var(--cw-ink-muted)]">{err.message}</p>
        </div>
      );
    }
    throw err;
  }

  if (!scenario) {
    notFound();
  }

  return <ScenarioDetailClient scenario={scenario} />;
}
