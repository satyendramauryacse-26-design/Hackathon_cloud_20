import type { IaasVmKey } from "@/config/cloudwise.config";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public" | "Private" | "Hybrid" | "Community";
export type VmSelectionMode = "auto" | IaasVmKey;

export interface ParameterOverrides {
  targetUtilisation?: number; // 0.1 to 1.0
  minInstances?: number; // >= 1
  scaleUpDelayHours?: number; // 0 to 6
  trafficMultiplier?: number; // 0.25 to 5
}

export interface WorkloadInput {
  name: string;
  description?: string;
  users: number;
  hourlyRps: number[]; // length 24
  storageGb: number;
  dataOutGb: number;
  needsOsControl: boolean;
  dataMustStayOnCampus: boolean;
  sharedWithPartnerInstitutions?: boolean;
  preferredVmSize?: VmSelectionMode;
  overrides?: ParameterOverrides;
}

export interface EffectiveParameters {
  targetUtilisation: number;
  minInstances: number;
  scaleUpDelayHours: number;
  hoursPerDay: number;
  daysPerMonth: number;
  hoursPerMonth: number;
  trafficMultiplier: number;
  isModifiedFromOfficial: boolean;
}

export interface HourlySimulationPoint {
  hour: number; // 0..23
  hourLabel: string; // "00:00"
  rps: number; // effective requests/sec
  requiredInstances: number; // ceil(rps / (cap * targetUtil)), >= min
  servingInstances: number; // active instances taking scale-up delay into account
  fixedPeakInstances: number; // constant peak provisioning
  safeCapacityRps: number; // serving * cap * targetUtil
  hardCapacityRps: number; // serving * cap
  overProvisionedInstances: number; // fixedPeak - required
  isSlaBreach: boolean; // serving < required
  breachSeverity: "none" | "warning" | "critical";
  breachGapInstances: number; // max(0, required - serving)
  unservedRpsAtTarget: number; // max(0, rps - safeCapacityRps)
  hourlyCostInr: number;
  fixedHourlyCostInr: number;
}

export interface ElasticitySimulationResult {
  engineLabel: string;
  instanceCapacityRps: number;
  hourlyRateInr: number;
  peakRps: number;
  avgRps: number;
  minRps: number;
  burstinessRatio: number; // peak / avg
  peakInstances: number;
  totalDailyRequiredInstanceHours: number;
  totalDailyFixedInstanceHours: number;
  overProvisioningWastePct: number;
  monthlyElasticComputeInr: number;
  monthlyFixedComputeInr: number;
  moneySavedByScalingInr: number;
  moneySavedByScalingPct: number;
  slaBreachHours: number[];
  criticalBreachHours: number[];
  breachCount: number;
  hourly: HourlySimulationPoint[];
}

export interface CostOptionBreakdown {
  id:
    | "iaas-ondemand"
    | "iaas-reserved"
    | "iaas-mixed"
    | "paas"
    | "saas"
    | "on-premise";
  label: string;
  shortLabel: string;
  serviceModel: ServiceModel | "On-Premise";
  vmSize?: IaasVmKey;
  instancesSummary: string;
  computeInr: number;
  storageInr: number;
  transferInr: number;
  totalInr: number;
  /** Upfront CapEx if applicable (on-premise) */
  upfrontCapexInr?: number;
  /** Monthly recurring cash cost excluding amortized CapEx */
  monthlyCashOpexInr?: number;
  formulaNote: string;
  isCheapest?: boolean;
  isRecommendedMatch?: boolean;
  slaBreachCount?: number;
  /** Mixed-plan specific metadata */
  reservedCount?: number;
}

export interface MixedPlanPoint {
  reservedInstances: number;
  reservedMonthlyCostInr: number;
  onDemandOverflowMonthlyCostInr: number;
  totalMonthlyComputeInr: number;
  isOptimal: boolean;
}

export interface MixedPlanAnalysis {
  vmKey: IaasVmKey;
  vmLabel: string;
  optimalReservedInstances: number;
  peakInstances: number;
  optimalComputeInr: number;
  pureOnDemandComputeInr: number;
  pureReservedComputeInr: number;
  savingsVsOnDemandInr: number;
  savingsVsReservedInr: number;
  curve: MixedPlanPoint[];
}

export interface BreakEvenPoint {
  month: number;
  onPremiseCumulativeInr: number;
  iaasOnDemandCumulativeInr: number;
  iaasReservedCumulativeInr: number;
  iaasMixedCumulativeInr: number;
  paasCumulativeInr: number;
  saasCumulativeInr: number;
}

export interface BreakEvenAnalysis {
  horizonMonths: number;
  onPremiseUpfrontInr: number;
  onPremiseMonthlyRecurringInr: number;
  onPremiseServers: number;
  bestCloudOptionId: string;
  bestCloudOptionLabel: string;
  bestCloudMonthlyTotalInr: number;
  breakEvenMonthVsBestCloud: number | null;
  breakEvenMonthVsOnDemand: number | null;
  breakEvenMonthVsReserved: number | null;
  breakEvenMonthVsMixed: number | null;
  breakEvenMonthVsPaas: number | null;
  summary: string;
  points: BreakEvenPoint[];
}

export interface FiredRule {
  ruleId: string;
  category: "service" | "deployment";
  title: string;
  condition: string;
  outcome: string;
  matched: boolean;
  explanation: string;
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  recommendedVmSize: IaasVmKey | null;
  confidence: "High" | "Medium";
  serviceReason: string;
  deploymentReason: string;
  summary: string;
  conceptsUsed: string[];
  tradeOffs: string[];
  firedRules: FiredRule[];
}

export interface EstimateResponse {
  generatedAt: string;
  workload: WorkloadInput;
  parameters: EffectiveParameters;
  selectedVmKey: IaasVmKey;
  selectedVmReason: string;
  trafficStats: {
    peakRps: number;
    avgRps: number;
    minRps: number;
    totalDailyRequests: number;
    burstinessRatio: number;
    peakHour: number;
  };
  costBreakdown: CostOptionBreakdown[];
  allIaasSizesComparison: Array<{
    vmKey: IaasVmKey;
    label: string;
    capacityRps: number;
    hourlyRateInr: number;
    peakInstances: number;
    onDemandComputeInr: number;
    reservedComputeInr: number;
    mixedOptimalComputeInr: number;
    mixedOptimalReserved: number;
    slaBreachCount: number;
    wastePct: number;
  }>;
  cheapestOptionId: CostOptionBreakdown["id"];
  elasticityIaas: ElasticitySimulationResult;
  elasticityPaas: ElasticitySimulationResult;
  mixedPlan: MixedPlanAnalysis;
  breakEven: BreakEvenAnalysis;
  recommendation: RecommendationResult;
}

export interface SavedScenario {
  id: string;
  name: string;
  authorNote?: string;
  createdAt: string;
  updatedAt: string;
  workload: WorkloadInput;
  estimate: EstimateResponse;
  storageBackend?: "postgres" | "local-dev";
}

export interface WorkloadTemplate {
  id: string;
  name: string;
  badge: string;
  tagline: string;
  workload: WorkloadInput;
}
