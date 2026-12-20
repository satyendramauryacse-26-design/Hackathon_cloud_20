import React from "react";
import { AdvisorWorkspace } from "@/components/AdvisorWorkspace";
import { getScenarioById, StorageNotConfiguredError } from "@/lib/storage";
import type { WorkloadInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ clone?: string }>;
}) {
  const { clone } = await searchParams;
  let initialWorkload: WorkloadInput | undefined;

  if (clone) {
    try {
      const scenario = await getScenarioById(clone);
      if (scenario) {
        initialWorkload = {
          ...scenario.workload,
          name: `${scenario.workload.name} (Copy)`,
        };
      }
    } catch (err) {
      if (!(err instanceof StorageNotConfiguredError)) {
        console.error("[HomePage clone lookup]", err);
      }
    }
  }

  return <AdvisorWorkspace initialWorkload={initialWorkload} />;
}
