import { z } from "zod";

export const parameterOverridesSchema = z
  .object({
    targetUtilisation: z
      .number()
      .min(0.1, "Target utilisation must be at least 10% (0.1).")
      .max(1.0, "Target utilisation cannot exceed 100% (1.0).")
      .optional(),
    minInstances: z
      .number()
      .int("Minimum instances must be a whole number.")
      .min(1, "Minimum instances must be at least 1.")
      .max(50, "Minimum instances cannot exceed 50.")
      .optional(),
    scaleUpDelayHours: z
      .number()
      .int("Scale-up delay must be a whole number of hours.")
      .min(0, "Scale-up delay cannot be negative.")
      .max(6, "Scale-up delay cannot exceed 6 hours.")
      .optional(),
    trafficMultiplier: z
      .number()
      .min(0.25, "Traffic multiplier must be at least 0.25x.")
      .max(5, "Traffic multiplier cannot exceed 5x.")
      .optional(),
  })
  .optional();

export const workloadInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workload name must be at least 2 characters.")
    .max(80, "Workload name must be 80 characters or fewer."),
  description: z.string().trim().max(400).optional(),
  users: z
    .number({ invalid_type_error: "Users must be a number." })
    .int("Users must be a whole number.")
    .min(1, "At least 1 user is required.")
    .max(1_000_000, "Users cannot exceed 1,000,000."),
  hourlyRps: z
    .array(
      z
        .number({ invalid_type_error: "Each hourly traffic value must be a number." })
        .finite("Traffic values must be finite numbers.")
        .min(0, "Traffic req/s cannot be negative.")
        .max(50_000, "Each hour cannot exceed 50,000 req/s.")
    )
    .length(24, "Traffic curve must contain exactly 24 hourly values (00:00 to 23:00)."),
  storageGb: z
    .number({ invalid_type_error: "Storage GB must be a number." })
    .finite()
    .min(0, "Storage GB cannot be negative.")
    .max(1_000_000, "Storage GB cannot exceed 1,000,000."),
  dataOutGb: z
    .number({ invalid_type_error: "Data transfer out GB must be a number." })
    .finite()
    .min(0, "Data transfer out GB cannot be negative.")
    .max(1_000_000, "Data transfer out GB cannot exceed 1,000,000."),
  needsOsControl: z.boolean(),
  dataMustStayOnCampus: z.boolean(),
  sharedWithPartnerInstitutions: z.boolean().optional().default(false),
  preferredVmSize: z
    .enum(["auto", "small", "medium", "large"])
    .optional()
    .default("auto"),
  overrides: parameterOverridesSchema,
});

export const saveScenarioSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Scenario name must be at least 2 characters.")
    .max(80, "Scenario name must be 80 characters or fewer.")
    .optional(),
  authorNote: z.string().trim().max(240).optional(),
  workload: workloadInputSchema,
});

export const parseWorkloadRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(10, "Please describe your workload in at least 10 characters.")
    .max(1200, "Description must be 1,200 characters or fewer."),
});
