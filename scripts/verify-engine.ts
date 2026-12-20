import assert from "node:assert/strict";
import {
  ABES_RATE_CARD,
  SYSTEM_PARAMETERS,
} from "../src/config/cloudwise.config";
import {
  computeInstancesNeeded,
  estimateWorkload,
  resolveEffectiveParameters,
} from "../src/lib/calculator";
import { WORKLOAD_TEMPLATES } from "../src/lib/templates";

const params = resolveEffectiveParameters();

// 1. Verify exact Page 1 official constants
assert.equal(SYSTEM_PARAMETERS.targetUtilisation, 0.7);
assert.equal(SYSTEM_PARAMETERS.minInstances, 1);
assert.equal(SYSTEM_PARAMETERS.scaleUpDelayHours, 1);
assert.equal(SYSTEM_PARAMETERS.hoursPerMonth, 720);
assert.equal(ABES_RATE_CARD.iaasVms.small.hourlyRateInr, 4);
assert.equal(ABES_RATE_CARD.iaasVms.medium.hourlyRateInr, 8);
assert.equal(ABES_RATE_CARD.iaasVms.large.hourlyRateInr, 16);
assert.equal(ABES_RATE_CARD.reservedIaas.discountRate, 0.4);
assert.equal(ABES_RATE_CARD.paas.hourlyRateInr, 6);
assert.equal(ABES_RATE_CARD.paas.capacityRps, 150);
assert.equal(ABES_RATE_CARD.saas.monthlyRatePerUserInr, 150);
assert.equal(ABES_RATE_CARD.onPremise.upfrontCostInr, 240000);
assert.equal(ABES_RATE_CARD.onPremise.amortizationMonths, 36);
assert.equal(ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr, 3000);
assert.equal(ABES_RATE_CARD.storage.ratePerGbMonthInr, 2);
assert.equal(ABES_RATE_CARD.dataTransferOut.ratePerGbInr, 5);

// 2. Verify instances formula edge cases
assert.equal(computeInstancesNeeded(0, 100, params), 1, "min instances must clamp 0 -> 1");
assert.equal(computeInstancesNeeded(70, 100, params), 1, "70 / (100*0.7) = 1 exact");
assert.equal(computeInstancesNeeded(71, 100, params), 2, "71 / 70 = 1.014 -> ceil 2");
assert.equal(computeInstancesNeeded(280, 400, params), 1, "280 / (400*0.7) = 1 exact");
assert.equal(computeInstancesNeeded(281, 400, params), 2, "281 / 280 -> ceil 2");

// 3. Verify flat 24-hour workload math exactly by hand
const flatEstimate = estimateWorkload({
  name: "Hand-Verified Flat Test",
  users: 10,
  hourlyRps: Array(24).fill(70), // 1 VM Small exact per hour!
  storageGb: 100, // ₹200
  dataOutGb: 50, // ₹250
  needsOsControl: false,
  dataMustStayOnCampus: false,
  preferredVmSize: "small",
});

const byId = new Map(flatEstimate.costBreakdown.map((c) => [c.id, c]));
assert.equal(byId.get("iaas-ondemand")!.computeInr, 2880); // 1 * 720 * ₹4
assert.equal(byId.get("iaas-ondemand")!.storageInr, 200);
assert.equal(byId.get("iaas-ondemand")!.transferInr, 250);
assert.equal(byId.get("iaas-ondemand")!.totalInr, 3330);
assert.equal(byId.get("iaas-reserved")!.computeInr, 1728); // 2880 * 0.60
assert.equal(byId.get("paas")!.computeInr, 4320); // 1 * 720 * ₹6
assert.equal(byId.get("saas")!.computeInr, 1500); // 10 * ₹150
assert.equal(flatEstimate.elasticityIaas.breachCount, 0);
assert.equal(flatEstimate.elasticityIaas.overProvisioningWastePct, 0);
assert.equal(flatEstimate.mixedPlan.optimalReservedInstances, 1);

// On-premise: 1 server = 240000/36 + 3000 = 9666.67
assert.equal(byId.get("on-premise")!.computeInr, 9666.67);

// 4. Verify abrupt spike triggers SLA breach caused by 1-hour scale-up delay
const spikeHours = Array(24).fill(70); // needs 1 VM Small
spikeHours[12] = 280; // jumps to 4 VM Small -> 3 VMs short during hour 12!
const spikeEstimate = estimateWorkload({
  name: "Noon Spike Test",
  users: 500,
  hourlyRps: spikeHours,
  storageGb: 0,
  dataOutGb: 0,
  needsOsControl: true,
  dataMustStayOnCampus: false,
  preferredVmSize: "small",
});
assert.deepEqual(spikeEstimate.elasticityIaas.slaBreachHours, [12]);
assert.equal(spikeEstimate.recommendation.serviceModel, "IaaS");
assert.equal(spikeEstimate.recommendation.deploymentModel, "Public");
assert.ok(spikeEstimate.elasticityIaas.overProvisioningWastePct > 50);

// 5. Verify all 4 deployment models are reachable across templates
const deployments = new Set(
  WORKLOAD_TEMPLATES.map((tpl) => estimateWorkload(tpl.workload).recommendation.deploymentModel)
);
assert.ok(deployments.has("Public"), "Expected Public template");
assert.ok(deployments.has("Hybrid"), "Expected Hybrid template");
assert.ok(deployments.has("Community"), "Expected Community template");

const privateCheck = estimateWorkload({
  name: "Small Campus Private",
  users: 40,
  hourlyRps: Array(24).fill(20),
  storageGb: 50,
  dataOutGb: 20,
  needsOsControl: false,
  dataMustStayOnCampus: true,
});
assert.equal(privateCheck.recommendation.deploymentModel, "Private");

// 6. Verify Mixed Plan always <= min(Pure On-Demand, Pure Reserved)
for (const tpl of WORKLOAD_TEMPLATES) {
  const est = estimateWorkload(tpl.workload);
  assert.ok(
    est.mixedPlan.optimalComputeInr <= est.mixedPlan.pureOnDemandComputeInr + 0.01,
    `Mixed plan exceeded pure on-demand for ${tpl.name}`
  );
  assert.ok(
    est.mixedPlan.optimalComputeInr <= est.mixedPlan.pureReservedComputeInr + 0.01,
    `Mixed plan exceeded pure reserved for ${tpl.name}`
  );
}

console.log("✅ All CloudWise engine assertions passed!");
console.log("   Flat test cheapest:", flatEstimate.cheapestOptionId);
console.log("   Noon spike SLA breach hours:", spikeEstimate.elasticityIaas.slaBreachHours);
console.log("   Template recommendations:");
for (const tpl of WORKLOAD_TEMPLATES) {
  const est = estimateWorkload(tpl.workload);
  console.log(
    `   - ${tpl.name}: ${est.recommendation.serviceModel} / ${est.recommendation.deploymentModel} | Breaches: ${est.elasticityIaas.breachCount}h | Mixed opt r=${est.mixedPlan.optimalReservedInstances}`
  );
}
