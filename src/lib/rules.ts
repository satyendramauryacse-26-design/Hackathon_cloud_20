import { RECOMMENDATION_THRESHOLDS } from "@/config/cloudwise.config";
import type { DeploymentModel, ServiceModel } from "@/lib/types";

export interface DecisionRuleDefinition {
  id: string;
  priority: number;
  category: "service" | "deployment";
  title: string;
  condition: string;
  outcome: ServiceModel | DeploymentModel;
  rationale: string;
  unitConcept: string;
}

/**
 * Authoritative rule catalog displayed on "/how-we-decide" AND evaluated in
 * exact priority order by src/lib/calculator.ts.
 */
export const DECISION_RULES: DecisionRuleDefinition[] = [
  // SERVICE MODEL RULES (evaluated in priority order S1 -> S5)
  {
    id: "S1",
    priority: 1,
    category: "service",
    title: "OS-Level Control Required",
    condition: "needsOsControl === true",
    outcome: "IaaS",
    rationale:
      "When a workload requires custom kernels, specific OS packages, Docker daemons, or root SSH access, PaaS/SaaS abstract away the required control layer. IaaS provides virtual machines with full OS ownership.",
    unitConcept: "Service Models (IaaS shared responsibility)",
  },
  {
    id: "S2",
    priority: 2,
    category: "service",
    title: "Small-Team Turnkey Workload",
    condition: `needsOsControl === false AND users <= ${RECOMMENDATION_THRESHOLDS.saasMaxUsers} AND SaaS is cheaper than or within 20% of PaaS`,
    outcome: "SaaS",
    rationale:
      "For compact teams without OS customisation needs, per-seat SaaS eliminates ops overhead, patching, and scaling delays altogether with predictable measured billing.",
    unitConcept: "Cloud Economics & SaaS",
  },
  {
    id: "S3",
    priority: 3,
    category: "service",
    title: "Sustained High Throughput Economics",
    condition: `needsOsControl === false AND avgRps >= ${RECOMMENDATION_THRESHOLDS.highThroughputAvgRps} AND peak/avg ratio <= ${RECOMMENDATION_THRESHOLDS.steadyRatioThreshold} AND Reserved/Mixed IaaS beats PaaS`,
    outcome: "IaaS",
    rationale:
      "High, predictable 24x7 traffic benefits strongly from Reserved IaaS (40% off for 720 hours) or a Mixed base+burst plan, reducing per-request compute cost below PaaS.",
    unitConcept: "Reserved Economics & Pay-As-You-Go",
  },
  {
    id: "S4",
    priority: 4,
    category: "service",
    title: "Elastic / Bursty Application Load",
    condition: `needsOsControl === false AND (peak/avg ratio >= ${RECOMMENDATION_THRESHOLDS.burstyRatioThreshold} OR PaaS total <= cheapest IaaS total)`,
    outcome: "PaaS",
    rationale:
      "Spiky workloads (food delivery mealtimes, registration rushes) gain rapid single-instance scaling on PaaS without managing VM fleets, OS patches, or right-sizing.",
    unitConcept: "Elasticity & PaaS",
  },
  {
    id: "S5",
    priority: 5,
    category: "service",
    title: "Balanced Managed Default",
    condition: "Fallback when OS control is not required and no earlier rule matched",
    outcome: "PaaS",
    rationale:
      "Startups without dedicated DevOps staff ship faster on PaaS with built-in scaling, TLS, and measured hourly billing.",
    unitConcept: "PaaS & On-Demand Self-Service",
  },

  // DEPLOYMENT MODEL RULES (evaluated in priority order D1 -> D4)
  {
    id: "D1",
    priority: 1,
    category: "deployment",
    title: "Shared Inter-College Consortium",
    condition: "sharedWithPartnerInstitutions === true",
    outcome: "Community",
    rationale:
      "Infrastructure jointly governed by multiple institutions sharing similar compliance, syllabus, or academic missions (e.g., AKTU partner colleges) matches the Community cloud model.",
    unitConcept: "Community Deployment Model",
  },
  {
    id: "D2",
    priority: 2,
    category: "deployment",
    title: "Campus Data Residency + Elastic Burst",
    condition: `dataMustStayOnCampus === true AND (peak/avg ratio >= ${RECOMMENDATION_THRESHOLDS.burstyRatioThreshold} OR dataOutGb >= ${RECOMMENDATION_THRESHOLDS.hybridEgressThresholdGb} OR peakRps >= ${RECOMMENDATION_THRESHOLDS.hybridPeakRpsThreshold})`,
    outcome: "Hybrid",
    rationale:
      "Keep sensitive student/campus databases on local on-premise infrastructure for sovereignty while bursting stateless web/API traffic or serving large egress spikes via public cloud.",
    unitConcept: "Hybrid Deployment Model",
  },
  {
    id: "D3",
    priority: 3,
    category: "deployment",
    title: "Strict On-Campus Sovereignty",
    condition: "dataMustStayOnCampus === true (steady, low-burst load)",
    outcome: "Private",
    rationale:
      "When data cannot leave campus and demand lacks large burst spikes, hosting the entire workload inside a dedicated campus Private cloud satisfies residency and avoids external egress risk.",
    unitConcept: "Private Deployment Model",
  },
  {
    id: "D4",
    priority: 4,
    category: "deployment",
    title: "Open Internet Startup Workload",
    condition: "dataMustStayOnCampus === false AND sharedWithPartnerInstitutions === false",
    outcome: "Public",
    rationale:
      "Without residency or consortium constraints, Public cloud maximizes elasticity, zero upfront CapEx, pay-as-you-go pricing, and global reach.",
    unitConcept: "Public Deployment Model",
  },
];
