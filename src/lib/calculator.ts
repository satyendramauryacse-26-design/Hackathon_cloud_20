import {
  ABES_RATE_CARD,
  RECOMMENDATION_THRESHOLDS,
  SYSTEM_PARAMETERS,
  type IaasVmKey,
} from "@/config/cloudwise.config";
import { formatHour, formatInr } from "@/lib/format";
import { DECISION_RULES } from "@/lib/rules";
import type {
  BreakEvenAnalysis,
  BreakEvenPoint,
  CostOptionBreakdown,
  EffectiveParameters,
  ElasticitySimulationResult,
  EstimateResponse,
  FiredRule,
  HourlySimulationPoint,
  MixedPlanAnalysis,
  MixedPlanPoint,
  RecommendationResult,
  WorkloadInput,
} from "@/lib/types";

const VM_KEYS: IaasVmKey[] = ["small", "medium", "large"];

export function resolveEffectiveParameters(
  overrides?: WorkloadInput["overrides"]
): EffectiveParameters {
  const targetUtilisation =
    overrides?.targetUtilisation ?? SYSTEM_PARAMETERS.targetUtilisation;
  const minInstances =
    overrides?.minInstances ?? SYSTEM_PARAMETERS.minInstances;
  const scaleUpDelayHours =
    overrides?.scaleUpDelayHours ?? SYSTEM_PARAMETERS.scaleUpDelayHours;
  const trafficMultiplier = overrides?.trafficMultiplier ?? 1;

  const isModifiedFromOfficial =
    Math.abs(targetUtilisation - SYSTEM_PARAMETERS.targetUtilisation) > 1e-6 ||
    minInstances !== SYSTEM_PARAMETERS.minInstances ||
    scaleUpDelayHours !== SYSTEM_PARAMETERS.scaleUpDelayHours ||
    Math.abs(trafficMultiplier - 1) > 1e-6;

  return {
    targetUtilisation,
    minInstances,
    scaleUpDelayHours,
    hoursPerDay: SYSTEM_PARAMETERS.hoursPerDay,
    daysPerMonth: SYSTEM_PARAMETERS.daysPerMonth,
    hoursPerMonth: SYSTEM_PARAMETERS.hoursPerMonth,
    trafficMultiplier,
    isModifiedFromOfficial,
  };
}

/**
 * Core Page-1 formula:
 * instancesNeeded = max(minInstances, ceil(rps / (capacity * targetUtilisation)))
 */
export function computeInstancesNeeded(
  rps: number,
  capacityRps: number,
  params: EffectiveParameters
): number {
  const safeRps = Math.max(0, rps);
  const effectiveCap = capacityRps * params.targetUtilisation;
  if (effectiveCap <= 0) return params.minInstances;
  const raw = Math.ceil(safeRps / effectiveCap);
  return Math.max(params.minInstances, raw);
}

/**
 * Simulates a repeating 24-hour curve with `scaleUpDelayHours`.
 *
 * How scale-up delay works:
 * - Scale-DOWN is immediate (no delay).
 * - Scale-UP takes `delay` hours before newly launched instances serve traffic.
 * - We run a 2-pass 48-hour simulation and take the second 24 hours so midnight
 *   transitions (23:00 -> 00:00) reflect steady-state repeating traffic.
 * - An SLA breach occurs in any hour where `servingInstances < requiredInstances`.
 *   Severity is "critical" when raw RPS exceeds `serving * capacity` (100% hard cap),
 *   or "warning" when it exceeds `serving * capacity * targetUtilisation` (70% SLA cap).
 */
export function simulateElasticity(
  hourlyRps: number[],
  engineLabel: string,
  capacityRps: number,
  hourlyRateInr: number,
  params: EffectiveParameters
): ElasticitySimulationResult {
  const required = hourlyRps.map((rps) =>
    computeInstancesNeeded(rps, capacityRps, params)
  );
  const peakInstances = Math.max(...required, params.minInstances);
  const delay = Math.max(0, Math.floor(params.scaleUpDelayHours));

  // Track queued scale-ups across a 48h warm-up + steady-state cycle.
  // readyByHour[t] holds the maximum serving count that becomes ready at tick t.
  const totalTicks = 48;
  const servingTicks: number[] = new Array(totalTicks).fill(required[0]);

  let currentServing = required[0];
  // Pending arrivals: map tick -> max requested capacity becoming ready at that tick
  const pendingArrivals = new Map<number, number>();

  for (let t = 0; t < totalTicks; t++) {
    const h = t % 24;
    const req = required[h];

    // Activate any instances whose boot delay completed at tick t
    const arrived = pendingArrivals.get(t);
    if (arrived !== undefined) {
      currentServing = Math.max(currentServing, arrived);
      pendingArrivals.delete(t);
    }

    if (delay === 0) {
      currentServing = req;
    } else if (req < currentServing) {
      // Scale-down is immediate, cancel any higher pending arrival above req
      currentServing = req;
      for (const [futureTick, cap] of pendingArrivals.entries()) {
        if (cap > req) {
          pendingArrivals.set(futureTick, req);
        }
      }
    } else if (req > currentServing) {
      // Schedule scale-up to become ready after `delay` hours
      const readyAt = t + delay;
      const existing = pendingArrivals.get(readyAt) ?? 0;
      if (req > existing) {
        pendingArrivals.set(readyAt, req);
      }
    }

    // Never serve more than what is actually ready (and never below min)
    servingTicks[t] = Math.max(params.minInstances, currentServing);
  }

  const hourly: HourlySimulationPoint[] = [];
  const slaBreachHours: number[] = [];
  const criticalBreachHours: number[] = [];

  for (let h = 0; h < 24; h++) {
    const rps = hourlyRps[h];
    const req = required[h];
    const serving = servingTicks[24 + h];
    const safeCapacityRps = serving * capacityRps * params.targetUtilisation;
    const hardCapacityRps = serving * capacityRps;
    const isSlaBreach = serving < req;
    const breachGapInstances = Math.max(0, req - serving);
    const unservedRpsAtTarget = Math.max(0, rps - safeCapacityRps);
    const breachSeverity: HourlySimulationPoint["breachSeverity"] = !isSlaBreach
      ? "none"
      : rps > hardCapacityRps
        ? "critical"
        : "warning";

    if (isSlaBreach) slaBreachHours.push(h);
    if (breachSeverity === "critical") criticalBreachHours.push(h);

    hourly.push({
      hour: h,
      hourLabel: formatHour(h),
      rps: round2(rps),
      requiredInstances: req,
      servingInstances: serving,
      fixedPeakInstances: peakInstances,
      safeCapacityRps: round2(safeCapacityRps),
      hardCapacityRps: round2(hardCapacityRps),
      overProvisionedInstances: Math.max(0, peakInstances - req),
      isSlaBreach,
      breachSeverity,
      breachGapInstances,
      unservedRpsAtTarget: round2(unservedRpsAtTarget),
      hourlyCostInr: req * hourlyRateInr,
      fixedHourlyCostInr: peakInstances * hourlyRateInr,
    });
  }

  const totalDailyRequiredInstanceHours = required.reduce((a, b) => a + b, 0);
  const totalDailyFixedInstanceHours = peakInstances * params.hoursPerDay;
  const wasteInstanceHours = Math.max(
    0,
    totalDailyFixedInstanceHours - totalDailyRequiredInstanceHours
  );
  const overProvisioningWastePct =
    totalDailyFixedInstanceHours > 0
      ? (wasteInstanceHours / totalDailyFixedInstanceHours) * 100
      : 0;

  const monthlyElasticComputeInr =
    totalDailyRequiredInstanceHours * params.daysPerMonth * hourlyRateInr;
  const monthlyFixedComputeInr =
    totalDailyFixedInstanceHours * params.daysPerMonth * hourlyRateInr;
  const moneySavedByScalingInr = Math.max(
    0,
    monthlyFixedComputeInr - monthlyElasticComputeInr
  );
  const moneySavedByScalingPct =
    monthlyFixedComputeInr > 0
      ? (moneySavedByScalingInr / monthlyFixedComputeInr) * 100
      : 0;

  const peakRps = Math.max(...hourlyRps);
  const minRps = Math.min(...hourlyRps);
  const avgRps = hourlyRps.reduce((a, b) => a + b, 0) / 24;
  const burstinessRatio = avgRps > 0 ? peakRps / avgRps : 1;

  return {
    engineLabel,
    instanceCapacityRps: capacityRps,
    hourlyRateInr,
    peakRps: round2(peakRps),
    avgRps: round2(avgRps),
    minRps: round2(minRps),
    burstinessRatio: round2(burstinessRatio),
    peakInstances,
    totalDailyRequiredInstanceHours,
    totalDailyFixedInstanceHours,
    overProvisioningWastePct: round2(overProvisioningWastePct),
    monthlyElasticComputeInr: round2(monthlyElasticComputeInr),
    monthlyFixedComputeInr: round2(monthlyFixedComputeInr),
    moneySavedByScalingInr: round2(moneySavedByScalingInr),
    moneySavedByScalingPct: round2(moneySavedByScalingPct),
    slaBreachHours,
    criticalBreachHours,
    breachCount: slaBreachHours.length,
    hourly,
  };
}

/**
 * Bonus feature: Mixed Plan Optimizer.
 * Evaluates every possible reserved base count `r` from 0 to peakInstances,
 * combining Reserved IaaS (40% off × 720h) with On-Demand overflow for peak hours.
 */
export function optimizeMixedPlan(
  vmKey: IaasVmKey,
  hourlyRequired: number[],
  params: EffectiveParameters
): MixedPlanAnalysis {
  const vm = ABES_RATE_CARD.iaasVms[vmKey];
  const peakInstances = Math.max(...hourlyRequired, params.minInstances);
  const reservedHourlyRate =
    vm.hourlyRateInr * (1 - ABES_RATE_CARD.reservedIaas.discountRate);

  const curve: MixedPlanPoint[] = [];
  let bestIndex = 0;
  let bestCost = Number.POSITIVE_INFINITY;

  for (let r = 0; r <= peakInstances; r++) {
    const reservedMonthlyCostInr =
      r * ABES_RATE_CARD.reservedIaas.billedHoursPerMonth * reservedHourlyRate;
    const dailyOverflowInstanceHours = hourlyRequired.reduce(
      (sum, req) => sum + Math.max(0, req - r),
      0
    );
    const onDemandOverflowMonthlyCostInr =
      dailyOverflowInstanceHours * params.daysPerMonth * vm.hourlyRateInr;
    const totalMonthlyComputeInr =
      reservedMonthlyCostInr + onDemandOverflowMonthlyCostInr;

    if (totalMonthlyComputeInr < bestCost - 1e-6) {
      bestCost = totalMonthlyComputeInr;
      bestIndex = r;
    }

    curve.push({
      reservedInstances: r,
      reservedMonthlyCostInr: round2(reservedMonthlyCostInr),
      onDemandOverflowMonthlyCostInr: round2(onDemandOverflowMonthlyCostInr),
      totalMonthlyComputeInr: round2(totalMonthlyComputeInr),
      isOptimal: false,
    });
  }

  curve[bestIndex].isOptimal = true;
  const pureOnDemandComputeInr = curve[0].totalMonthlyComputeInr;
  const pureReservedComputeInr = curve[peakInstances].totalMonthlyComputeInr;

  return {
    vmKey,
    vmLabel: vm.label,
    optimalReservedInstances: bestIndex,
    peakInstances,
    optimalComputeInr: round2(bestCost),
    pureOnDemandComputeInr: round2(pureOnDemandComputeInr),
    pureReservedComputeInr: round2(pureReservedComputeInr),
    savingsVsOnDemandInr: round2(
      Math.max(0, pureOnDemandComputeInr - bestCost)
    ),
    savingsVsReservedInr: round2(
      Math.max(0, pureReservedComputeInr - bestCost)
    ),
    curve,
  };
}

/**
 * Computes exact break-even month when on-premise becomes cheaper than a cloud option.
 * At month m:
 *   onPrem(m) = upfrontCapex + m * (powerAndUpkeep + storage + transfer)
 *   cloud(m)  = m * (cloudCompute + storage + transfer)
 * Storage & transfer cancel out cleanly; crossover occurs when:
 *   m >= upfrontCapex / (cloudCompute - powerAndUpkeep)
 */
function findBreakEvenMonth(
  upfrontCapexInr: number,
  onPremPowerInr: number,
  cloudComputeInr: number,
  horizonMonths: number
): number | null {
  const monthlyAdvantage = cloudComputeInr - onPremPowerInr;
  if (monthlyAdvantage <= 0) return null;
  const exactMonth = Math.ceil(upfrontCapexInr / monthlyAdvantage);
  return exactMonth <= horizonMonths ? exactMonth : null;
}

export function buildBreakEvenAnalysis(
  onPremServers: number,
  costBreakdown: CostOptionBreakdown[],
  storageInr: number,
  transferInr: number,
  horizonMonths = SYSTEM_PARAMETERS.breakEvenHorizonMonths
): BreakEvenAnalysis {
  const upfront = onPremServers * ABES_RATE_CARD.onPremise.upfrontCostInr;
  const monthlyPower =
    onPremServers * ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr;
  const onPremMonthlyRecurring = monthlyPower + storageInr + transferInr;

  const byId = new Map(costBreakdown.map((item) => [item.id, item]));
  const iaasOnDemand = byId.get("iaas-ondemand")!;
  const iaasReserved = byId.get("iaas-reserved")!;
  const iaasMixed = byId.get("iaas-mixed")!;
  const paas = byId.get("paas")!;
  const saas = byId.get("saas")!;

  const cloudCandidates = [iaasOnDemand, iaasReserved, iaasMixed, paas, saas];
  const bestCloud = cloudCandidates.reduce((min, cur) =>
    cur.totalInr < min.totalInr ? cur : min
  );

  const points: BreakEvenPoint[] = [];
  for (let m = 0; m <= horizonMonths; m++) {
    points.push({
      month: m,
      onPremiseCumulativeInr: round2(upfront + m * onPremMonthlyRecurring),
      iaasOnDemandCumulativeInr: round2(m * iaasOnDemand.totalInr),
      iaasReservedCumulativeInr: round2(m * iaasReserved.totalInr),
      iaasMixedCumulativeInr: round2(m * iaasMixed.totalInr),
      paasCumulativeInr: round2(m * paas.totalInr),
      saasCumulativeInr: round2(m * saas.totalInr),
    });
  }

  const breakEvenMonthVsBestCloud = findBreakEvenMonth(
    upfront,
    monthlyPower,
    bestCloud.computeInr,
    horizonMonths
  );
  const breakEvenMonthVsOnDemand = findBreakEvenMonth(
    upfront,
    monthlyPower,
    iaasOnDemand.computeInr,
    horizonMonths
  );
  const breakEvenMonthVsReserved = findBreakEvenMonth(
    upfront,
    monthlyPower,
    iaasReserved.computeInr,
    horizonMonths
  );
  const breakEvenMonthVsMixed = findBreakEvenMonth(
    upfront,
    monthlyPower,
    iaasMixed.computeInr,
    horizonMonths
  );
  const breakEvenMonthVsPaas = findBreakEvenMonth(
    upfront,
    monthlyPower,
    paas.computeInr,
    horizonMonths
  );

  const summary = breakEvenMonthVsBestCloud
    ? `On-premise (${onPremServers} server${onPremServers > 1 ? "s" : ""}, ${formatInr(upfront)} upfront) overtakes the cheapest cloud option (${bestCloud.shortLabel}) at month ${breakEvenMonthVsBestCloud}.`
    : `Within a ${horizonMonths}-month horizon, ${bestCloud.shortLabel} stays cheaper than owning ${onPremServers} on-premise server${onPremServers > 1 ? "s" : ""} (${formatInr(upfront)} upfront).`;

  return {
    horizonMonths,
    onPremiseUpfrontInr: upfront,
    onPremiseMonthlyRecurringInr: round2(onPremMonthlyRecurring),
    onPremiseServers: onPremServers,
    bestCloudOptionId: bestCloud.id,
    bestCloudOptionLabel: bestCloud.shortLabel,
    bestCloudMonthlyTotalInr: bestCloud.totalInr,
    breakEvenMonthVsBestCloud,
    breakEvenMonthVsOnDemand,
    breakEvenMonthVsReserved,
    breakEvenMonthVsMixed,
    breakEvenMonthVsPaas,
    summary,
    points,
  };
}

function buildRecommendation(
  workload: WorkloadInput,
  selectedVmKey: IaasVmKey,
  trafficStats: EstimateResponse["trafficStats"],
  costBreakdown: CostOptionBreakdown[]
): RecommendationResult {
  const byId = new Map(costBreakdown.map((item) => [item.id, item]));
  const saasTotal = byId.get("saas")!.totalInr;
  const paasTotal = byId.get("paas")!.totalInr;
  const iaasOnDemandTotal = byId.get("iaas-ondemand")!.totalInr;
  const iaasReservedTotal = byId.get("iaas-reserved")!.totalInr;
  const iaasMixedTotal = byId.get("iaas-mixed")!.totalInr;
  const bestIaasTotal = Math.min(
    iaasOnDemandTotal,
    iaasReservedTotal,
    iaasMixedTotal
  );

  const { users, needsOsControl, dataMustStayOnCampus, dataOutGb } = workload;
  const shared = Boolean(workload.sharedWithPartnerInstitutions);
  const { avgRps, peakRps, burstinessRatio } = trafficStats;

  const firedRules: FiredRule[] = [];

  // Evaluate Service Model Rules (S1 -> S5)
  const s1Match = needsOsControl;
  const s2Match =
    !needsOsControl &&
    users <= RECOMMENDATION_THRESHOLDS.saasMaxUsers &&
    saasTotal <= paasTotal * 1.2;
  const s3Match =
    !needsOsControl &&
    !s2Match &&
    avgRps >= RECOMMENDATION_THRESHOLDS.highThroughputAvgRps &&
    burstinessRatio <= RECOMMENDATION_THRESHOLDS.steadyRatioThreshold &&
    Math.min(iaasReservedTotal, iaasMixedTotal) < paasTotal;
  const s4Match =
    !needsOsControl &&
    !s2Match &&
    !s3Match &&
    (burstinessRatio >= RECOMMENDATION_THRESHOLDS.burstyRatioThreshold ||
      paasTotal <= bestIaasTotal);
  const s5Match = !s1Match && !s2Match && !s3Match && !s4Match;

  const serviceMatches: Record<string, { matched: boolean; detail: string }> = {
    S1: {
      matched: s1Match,
      detail: s1Match
        ? "OS-level control was requested, requiring full VM access."
        : "OS-level control is not required.",
    },
    S2: {
      matched: s2Match,
      detail: s2Match
        ? `${users} users (≤ ${RECOMMENDATION_THRESHOLDS.saasMaxUsers}) and SaaS (${formatInr(saasTotal)}) is competitive with PaaS (${formatInr(paasTotal)}).`
        : `${users} users or SaaS cost (${formatInr(saasTotal)}) exceeded the small-team threshold vs PaaS (${formatInr(paasTotal)}).`,
    },
    S3: {
      matched: s3Match,
      detail: s3Match
        ? `Steady high load (${avgRps.toFixed(0)} avg req/s, ratio ${burstinessRatio.toFixed(2)}×) makes Reserved/Mixed IaaS cheaper than PaaS.`
        : `Traffic is either below ${RECOMMENDATION_THRESHOLDS.highThroughputAvgRps} avg req/s or too spiky (ratio ${burstinessRatio.toFixed(2)}×) for pure steady-load IaaS.`,
    },
    S4: {
      matched: s4Match,
      detail: s4Match
        ? `Burstiness (${burstinessRatio.toFixed(2)}×) or PaaS pricing (${formatInr(paasTotal)} vs best IaaS ${formatInr(bestIaasTotal)}) favours managed elastic PaaS.`
        : "Skipped because an earlier rule already matched or IaaS beat PaaS on steady load.",
    },
    S5: {
      matched: s5Match,
      detail: s5Match
        ? "Applied balanced managed PaaS default."
        : "Not needed because a higher-priority rule matched.",
    },
  };

  for (const rule of DECISION_RULES.filter((r) => r.category === "service")) {
    const info = serviceMatches[rule.id];
    firedRules.push({
      ruleId: rule.id,
      category: "service",
      title: rule.title,
      condition: rule.condition,
      outcome: rule.outcome,
      matched: info.matched,
      explanation: info.detail,
    });
  }

  let serviceModel: RecommendationResult["serviceModel"] = "PaaS";
  let serviceReason = "";
  let recommendedVmSize: IaasVmKey | null = null;
  let confidence: "High" | "Medium" = "High";

  if (s1Match) {
    serviceModel = "IaaS";
    recommendedVmSize = selectedVmKey;
    serviceReason = `Because your workload explicitly requires OS-level control, IaaS (${ABES_RATE_CARD.iaasVms[selectedVmKey].label}) gives root access and custom runtime control that PaaS/SaaS hide.`;
  } else if (s2Match) {
    serviceModel = "SaaS";
    serviceReason = `With only ${users} users and no OS-level control needed, SaaS (${formatInr(saasTotal)}/mo) avoids infrastructure management and gives predictable per-seat measured pricing.`;
  } else if (s3Match) {
    serviceModel = "IaaS";
    recommendedVmSize = selectedVmKey;
    serviceReason = `High, steady demand (${avgRps.toFixed(0)} avg req/s, ${burstinessRatio.toFixed(2)}× peak/avg) lets Reserved or Mixed IaaS (${formatInr(Math.min(iaasReservedTotal, iaasMixedTotal))}/mo) undercut PaaS (${formatInr(paasTotal)}/mo).`;
  } else if (s4Match) {
    serviceModel = "PaaS";
    serviceReason = `Spiky demand (${burstinessRatio.toFixed(2)}× peak/avg ratio, peaking at ${peakRps.toFixed(0)} req/s) without OS-level control fits PaaS well — single-instance elastic scaling with zero VM ops overhead.`;
  } else {
    serviceModel = "PaaS";
    confidence = "Medium";
    serviceReason =
      "No OS control is needed and the workload sits in the balanced mid-tier, so PaaS minimizes operational effort while preserving elastic measured billing.";
  }

  // Evaluate Deployment Model Rules (D1 -> D4)
  const d1Match = shared;
  const d2Match =
    !shared &&
    dataMustStayOnCampus &&
    (burstinessRatio >= RECOMMENDATION_THRESHOLDS.burstyRatioThreshold ||
      dataOutGb >= RECOMMENDATION_THRESHOLDS.hybridEgressThresholdGb ||
      peakRps >= RECOMMENDATION_THRESHOLDS.hybridPeakRpsThreshold);
  const d3Match = !shared && dataMustStayOnCampus && !d2Match;
  const d4Match = !shared && !dataMustStayOnCampus;

  const deploymentMatches: Record<string, { matched: boolean; detail: string }> =
    {
      D1: {
        matched: d1Match,
        detail: d1Match
          ? "Shared governance across partner institutions was selected."
          : "Not a multi-institution consortium workload.",
      },
      D2: {
        matched: d2Match,
        detail: d2Match
          ? `Data must stay on campus, yet burst ratio (${burstinessRatio.toFixed(2)}×), peak (${peakRps.toFixed(0)} req/s), or egress (${dataOutGb} GB) warrants public-cloud burst capacity.`
          : "Does not combine strict campus residency with high burst/egress.",
      },
      D3: {
        matched: d3Match,
        detail: d3Match
          ? "Data must stay on campus and traffic lacks extreme burst/egress demands."
          : "Skipped because data can leave campus or hybrid burst triggered.",
      },
      D4: {
        matched: d4Match,
        detail: d4Match
          ? "No on-campus data residency or partner consortium constraints."
          : "On-campus or consortium constraint prevents pure public cloud.",
      },
    };

  for (const rule of DECISION_RULES.filter((r) => r.category === "deployment")) {
    const info = deploymentMatches[rule.id];
    firedRules.push({
      ruleId: rule.id,
      category: "deployment",
      title: rule.title,
      condition: rule.condition,
      outcome: rule.outcome,
      matched: info.matched,
      explanation: info.detail,
    });
  }

  let deploymentModel: RecommendationResult["deploymentModel"] = "Public";
  let deploymentReason = "";

  if (d1Match) {
    deploymentModel = "Community";
    deploymentReason =
      "Because this system is shared across partner colleges/institutions, a Community cloud pools infrastructure cost and enforces common academic policies.";
  } else if (d2Match) {
    deploymentModel = "Hybrid";
    deploymentReason = `Data must remain on campus, yet your traffic peaks at ${peakRps.toFixed(0)} req/s (${burstinessRatio.toFixed(2)}× burst) with ${dataOutGb} GB/mo egress — keeping databases on-premise while bursting compute to the public cloud gives both compliance and elasticity.`;
  } else if (d3Match) {
    deploymentModel = "Private";
    deploymentReason =
      "Data must remain strictly on campus and the load is modest/predictable, making a dedicated on-campus Private cloud the cleanest sovereignty choice.";
  } else {
    deploymentModel = "Public";
    deploymentReason =
      "No campus residency or consortium restrictions apply, so Public cloud unlocks pay-as-you-go pricing, instant elasticity, and zero upfront CapEx.";
  }

  const conceptsUsed = [
    serviceModel,
    `${deploymentModel} Deployment`,
    burstinessRatio >= 1.8 ? "Elasticity" : "Pay-as-you-go",
    "Measured Service",
    dataMustStayOnCampus ? "Data Residency" : "On-Demand Self-Service",
  ];

  const tradeOffs: string[] = [];
  if (serviceModel === "IaaS") {
    tradeOffs.push(
      "Full OS flexibility comes with patching, security hardening, and autoscaler tuning responsibility."
    );
  } else if (serviceModel === "PaaS") {
    tradeOffs.push(
      "Faster deployment and lower ops burden, but less control over custom OS packages or kernel tuning."
    );
  } else {
    tradeOffs.push(
      "Zero ops overhead, but per-user licensing climbs linearly if user count grows rapidly."
    );
  }

  if (deploymentModel === "Hybrid") {
    tradeOffs.push(
      "Requires VPN/secure tunnel between campus DB and cloud edge, plus split operational tooling."
    );
  } else if (deploymentModel === "Private") {
    tradeOffs.push(
      `High upfront server CapEx (${formatInr(ABES_RATE_CARD.onPremise.upfrontCostInr)} per VM-Large equivalent) and fixed peak sizing.`
    );
  } else if (deploymentModel === "Community") {
    tradeOffs.push(
      "Shared cost lowers CapEx per college, but requires clear SLA governance between member institutes."
    );
  } else {
    tradeOffs.push(
      "Watch out for outbound data transfer fees (₹5/GB) and the 1-hour scale-up delay during sudden traffic spikes."
    );
  }

  return {
    serviceModel,
    deploymentModel,
    recommendedVmSize,
    confidence,
    serviceReason,
    deploymentReason,
    summary: `Recommended: ${serviceModel} on ${deploymentModel} Cloud`,
    conceptsUsed,
    tradeOffs,
    firedRules,
  };
}

export function estimateWorkload(input: WorkloadInput): EstimateResponse {
  const params = resolveEffectiveParameters(input.overrides);
  const effectiveRps = input.hourlyRps.map((v) =>
    Math.max(0, v * params.trafficMultiplier)
  );

  // Compute traffic statistics
  let peakRps = 0;
  let peakHour = 0;
  let minRps = Number.POSITIVE_INFINITY;
  let sumRps = 0;
  for (let h = 0; h < 24; h++) {
    const r = effectiveRps[h];
    sumRps += r;
    if (r > peakRps) {
      peakRps = r;
      peakHour = h;
    }
    if (r < minRps) minRps = r;
  }
  if (!Number.isFinite(minRps)) minRps = 0;
  const avgRps = sumRps / 24;
  const burstinessRatio = avgRps > 0 ? peakRps / avgRps : 1;
  const totalDailyRequests = sumRps * 3600;

  // Evaluate all 3 IaaS VM sizes so user & evaluator can verify auto-selection
  const iaasSimulations = new Map<IaasVmKey, ElasticitySimulationResult>();
  const iaasMixedPlans = new Map<IaasVmKey, MixedPlanAnalysis>();

  const allIaasSizesComparison = VM_KEYS.map((vmKey) => {
    const vm = ABES_RATE_CARD.iaasVms[vmKey];
    const sim = simulateElasticity(
      effectiveRps,
      `${vm.label} (${vm.vcpu} vCPU, ${vm.ramGb} GB)`,
      vm.capacityRps,
      vm.hourlyRateInr,
      params
    );
    const mixed = optimizeMixedPlan(
      vmKey,
      sim.hourly.map((h) => h.requiredInstances),
      params
    );
    iaasSimulations.set(vmKey, sim);
    iaasMixedPlans.set(vmKey, mixed);

    return {
      vmKey,
      label: vm.label,
      capacityRps: vm.capacityRps,
      hourlyRateInr: vm.hourlyRateInr,
      peakInstances: sim.peakInstances,
      onDemandComputeInr: sim.monthlyElasticComputeInr,
      reservedComputeInr: mixed.pureReservedComputeInr,
      mixedOptimalComputeInr: mixed.optimalComputeInr,
      mixedOptimalReserved: mixed.optimalReservedInstances,
      slaBreachCount: sim.breachCount,
      wastePct: sim.overProvisioningWastePct,
    };
  });

  // Select VM size (auto picks lowest On-Demand IaaS monthly compute; ties break by smaller VM)
  let selectedVmKey: IaasVmKey = "small";
  let selectedVmReason = "";

  if (input.preferredVmSize && input.preferredVmSize !== "auto") {
    selectedVmKey = input.preferredVmSize;
    selectedVmReason = `Manually selected ${ABES_RATE_CARD.iaasVms[selectedVmKey].label} (${ABES_RATE_CARD.iaasVms[selectedVmKey].capacityRps} req/s at ₹${ABES_RATE_CARD.iaasVms[selectedVmKey].hourlyRateInr}/hr).`;
  } else {
    const best = allIaasSizesComparison.reduce((min, cur) =>
      cur.onDemandComputeInr < min.onDemandComputeInr ? cur : min
    );
    selectedVmKey = best.vmKey;
    selectedVmReason = `Auto-selected ${best.label} because it yields the lowest on-demand IaaS compute cost (${formatInr(best.onDemandComputeInr)}/mo) across Small, Medium, and Large.`;
  }

  const selectedVm = ABES_RATE_CARD.iaasVms[selectedVmKey];
  const elasticityIaas = iaasSimulations.get(selectedVmKey)!;
  const mixedPlan = iaasMixedPlans.get(selectedVmKey)!;

  // PaaS simulation
  const elasticityPaas = simulateElasticity(
    effectiveRps,
    ABES_RATE_CARD.paas.label,
    ABES_RATE_CARD.paas.capacityRps,
    ABES_RATE_CARD.paas.hourlyRateInr,
    params
  );

  // Common storage & egress charges (ABES Cloud rate card)
  const storageInr = round2(
    input.storageGb * ABES_RATE_CARD.storage.ratePerGbMonthInr
  );
  const transferInr = round2(
    input.dataOutGb * ABES_RATE_CARD.dataTransferOut.ratePerGbInr
  );

  // On-Premise (= VM Large capacity 400 req/s)
  const onPremServers = computeInstancesNeeded(
    peakRps,
    ABES_RATE_CARD.onPremise.capacityRps,
    params
  );
  const onPremAmortizedHw =
    (onPremServers * ABES_RATE_CARD.onPremise.upfrontCostInr) /
    ABES_RATE_CARD.onPremise.amortizationMonths;
  const onPremPower =
    onPremServers * ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr;
  const onPremComputeInr = round2(onPremAmortizedHw + onPremPower);

  // SaaS compute (per user/month, unlimited capacity)
  const saasComputeInr = round2(
    input.users * ABES_RATE_CARD.saas.monthlyRatePerUserInr
  );

  const reservedHourlyRate =
    selectedVm.hourlyRateInr * (1 - ABES_RATE_CARD.reservedIaas.discountRate);

  const costBreakdown: CostOptionBreakdown[] = [
    {
      id: "iaas-ondemand",
      label: `On-Demand IaaS (${selectedVm.label})`,
      shortLabel: "On-Demand IaaS",
      serviceModel: "IaaS",
      vmSize: selectedVmKey,
      instancesSummary: `${Math.min(...elasticityIaas.hourly.map((h) => h.requiredInstances))}–${elasticityIaas.peakInstances} elastic VMs`,
      computeInr: elasticityIaas.monthlyElasticComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(
        elasticityIaas.monthlyElasticComputeInr + storageInr + transferInr
      ),
      formulaNote: `${elasticityIaas.totalDailyRequiredInstanceHours} inst-hr/day × ${params.daysPerMonth} days × ₹${selectedVm.hourlyRateInr}/hr`,
      slaBreachCount: elasticityIaas.breachCount,
    },
    {
      id: "iaas-reserved",
      label: `Reserved IaaS (${selectedVm.label})`,
      shortLabel: "Reserved IaaS",
      serviceModel: "IaaS",
      vmSize: selectedVmKey,
      instancesSummary: `${elasticityIaas.peakInstances} reserved × 720h`,
      computeInr: mixedPlan.pureReservedComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(
        mixedPlan.pureReservedComputeInr + storageInr + transferInr
      ),
      formulaNote: `${elasticityIaas.peakInstances} VMs × 720 hrs × ₹${reservedHourlyRate.toFixed(2)}/hr (40% off)`,
      slaBreachCount: 0,
    },
    {
      id: "iaas-mixed",
      label: `Mixed Plan IaaS (Bonus · ${selectedVm.label})`,
      shortLabel: "Mixed IaaS",
      serviceModel: "IaaS",
      vmSize: selectedVmKey,
      instancesSummary: `${mixedPlan.optimalReservedInstances} base reserved + peak on-demand`,
      computeInr: mixedPlan.optimalComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(mixedPlan.optimalComputeInr + storageInr + transferInr),
      formulaNote: `Optimal r=${mixedPlan.optimalReservedInstances} reserved (720h) + on-demand burst overflow`,
      reservedCount: mixedPlan.optimalReservedInstances,
      slaBreachCount: elasticityIaas.breachCount,
    },
    {
      id: "paas",
      label: "PaaS App Instances",
      shortLabel: "PaaS",
      serviceModel: "PaaS",
      instancesSummary: `${Math.min(...elasticityPaas.hourly.map((h) => h.requiredInstances))}–${elasticityPaas.peakInstances} instances`,
      computeInr: elasticityPaas.monthlyElasticComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(
        elasticityPaas.monthlyElasticComputeInr + storageInr + transferInr
      ),
      formulaNote: `${elasticityPaas.totalDailyRequiredInstanceHours} inst-hr/day × ${params.daysPerMonth} days × ₹${ABES_RATE_CARD.paas.hourlyRateInr}/hr`,
      slaBreachCount: elasticityPaas.breachCount,
    },
    {
      id: "saas",
      label: "SaaS Subscription",
      shortLabel: "SaaS",
      serviceModel: "SaaS",
      instancesSummary: `${input.users.toLocaleString("en-IN")} seats · Unlimited cap`,
      computeInr: saasComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(saasComputeInr + storageInr + transferInr),
      formulaNote: `${input.users.toLocaleString("en-IN")} users × ₹${ABES_RATE_CARD.saas.monthlyRatePerUserInr}/user-mo`,
      slaBreachCount: 0,
    },
    {
      id: "on-premise",
      label: "On-Premise Server (= VM Large)",
      shortLabel: "On-Premise",
      serviceModel: "On-Premise",
      vmSize: "large",
      instancesSummary: `${onPremServers} physical server${onPremServers > 1 ? "s" : ""}`,
      computeInr: onPremComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(onPremComputeInr + storageInr + transferInr),
      upfrontCapexInr: onPremServers * ABES_RATE_CARD.onPremise.upfrontCostInr,
      monthlyCashOpexInr: round2(onPremPower + storageInr + transferInr),
      formulaNote: `${onPremServers} × (₹2,40,000 ÷ 36 mo + ₹3,000/mo power & upkeep)`,
      slaBreachCount: 0,
    },
  ];

  const cheapest = costBreakdown.reduce((min, cur) =>
    cur.totalInr < min.totalInr ? cur : min
  );
  cheapest.isCheapest = true;

  const trafficStats = {
    peakRps: round2(peakRps),
    avgRps: round2(avgRps),
    minRps: round2(minRps),
    totalDailyRequests: Math.round(totalDailyRequests),
    burstinessRatio: round2(burstinessRatio),
    peakHour,
  };

  const recommendation = buildRecommendation(
    input,
    selectedVmKey,
    trafficStats,
    costBreakdown
  );

  // Mark options matching the recommended service model
  for (const opt of costBreakdown) {
    if (opt.serviceModel === recommendation.serviceModel) {
      opt.isRecommendedMatch = true;
    }
  }

  const breakEven = buildBreakEvenAnalysis(
    onPremServers,
    costBreakdown,
    storageInr,
    transferInr
  );

  return {
    generatedAt: new Date().toISOString(),
    workload: input,
    parameters: params,
    selectedVmKey,
    selectedVmReason,
    trafficStats,
    costBreakdown,
    allIaasSizesComparison,
    cheapestOptionId: cheapest.id,
    elasticityIaas,
    elasticityPaas,
    mixedPlan,
    breakEven,
    recommendation,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
