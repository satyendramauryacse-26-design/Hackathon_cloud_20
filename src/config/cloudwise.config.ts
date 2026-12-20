/**
 * ============================================================================
 * CLOUDWISE — SINGLE SOURCE OF TRUTH CONFIGURATION
 * ABES Cloud Hackathon 2026 · Fundamental Cloud Computing (25VA302) · Problem 2
 * ============================================================================
 *
 * Every system parameter and ABES Cloud rate card value from Page 1 of the
 * problem statement lives in this ONE file so evaluators can inspect or edit
 * any value live during the viva.
 */

export const SYSTEM_PARAMETERS = {
  /** Target utilisation per instance (70% = 0.70) */
  targetUtilisation: 0.7,
  /** Minimum number of active instances at every hour */
  minInstances: 1,
  /** Hours before a newly launched instance begins serving traffic */
  scaleUpDelayHours: 1,
  /** Standard simulation window */
  hoursPerDay: 24,
  /** Standard billing month used across all cost comparisons */
  daysPerMonth: 30,
  /** Total hours in a 30-day billing month (24 × 30 = 720) */
  hoursPerMonth: 720,
  /** Default horizon for the on-premise vs cloud break-even chart */
  breakEvenHorizonMonths: 48,
} as const;

export type IaasVmKey = "small" | "medium" | "large";

export interface IaasVmSpec {
  key: IaasVmKey;
  label: string;
  vcpu: number;
  ramGb: number;
  hourlyRateInr: number;
  capacityRps: number;
}

export const ABES_RATE_CARD = {
  currencySymbol: "₹",
  currencyCode: "INR",
  providerName: "ABES Cloud (Simulated)",

  iaasVms: {
    small: {
      key: "small",
      label: "IaaS VM Small",
      vcpu: 2,
      ramGb: 4,
      hourlyRateInr: 4,
      capacityRps: 100,
    },
    medium: {
      key: "medium",
      label: "IaaS VM Medium",
      vcpu: 4,
      ramGb: 8,
      hourlyRateInr: 8,
      capacityRps: 200,
    },
    large: {
      key: "large",
      label: "IaaS VM Large",
      vcpu: 8,
      ramGb: 16,
      hourlyRateInr: 16,
      capacityRps: 400,
    },
  } satisfies Record<IaasVmKey, IaasVmSpec>,

  reservedIaas: {
    /** 40% discount relative to on-demand hourly rate */
    discountRate: 0.4,
    /** Billed across all 720 hours of a 30-day month */
    billedHoursPerMonth: 720,
  },

  paas: {
    label: "PaaS App Instance",
    hourlyRateInr: 6,
    capacityRps: 150,
    scalingStep: 1,
  },

  saas: {
    label: "SaaS Subscription",
    monthlyRatePerUserInr: 150,
    capacityDescription: "Unlimited",
  },

  onPremise: {
    label: "On-Premise Server (= VM Large)",
    upfrontCostInr: 240000, // ₹2,40,000 one-time per server
    amortizationMonths: 36, // spread over 36 months
    monthlyPowerAndUpkeepInr: 3000, // ₹3,000/month per server
    capacityRps: 400, // matches VM Large
    equivalentVm: "large" as IaasVmKey,
  },

  storage: {
    label: "Object / Block Storage",
    ratePerGbMonthInr: 2,
  },

  dataTransferOut: {
    label: "Data Transfer Out (Egress)",
    ratePerGbInr: 5,
  },
} as const;

/**
 * Rule thresholds referenced by both the recommendation engine and the
 * "/how-we-decide" transparency page. Keeping them here guarantees docs
 * and runtime logic can never drift apart.
 */
export const RECOMMENDATION_THRESHOLDS = {
  /** Workloads with <= this many users strongly favour SaaS when OS control isn't required */
  saasMaxUsers: 60,
  /** Workloads above this average RPS + predictable traffic favour Reserved / On-Prem / IaaS */
  highThroughputAvgRps: 260,
  /** Peak-to-average ratio >= this indicates spiky/bursty traffic ideal for elastic scaling */
  burstyRatioThreshold: 2.2,
  /** Peak-to-average ratio <= this indicates steady load suitable for reserved/on-prem */
  steadyRatioThreshold: 1.35,
  /** Significant egress/storage threshold that nudges hybrid architectures for on-campus data */
  hybridEgressThresholdGb: 200,
  /** Minimum peak RPS to trigger hybrid burst when data must stay on campus */
  hybridPeakRpsThreshold: 150,
} as const;

/**
 * Official problem identity used by /health and UI badges.
 */
export const PROBLEM_META = {
  hackathon: "ABES Cloud Hackathon 2026",
  course: "Fundamental Cloud Computing (25VA302)",
  problemNumber: 2,
  problemName: "CloudWise",
  subtitle: "A Service-Model, Deployment-Model & Cost Advisor",
} as const;
