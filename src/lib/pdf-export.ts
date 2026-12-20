"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatHour, formatInr, formatPercent } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

function pdfInr(amount: number): string {
  // Helvetica in jsPDF lacks the ₹ glyph reliably across PDF viewers, so prefix "INR "
  return `INR ${Math.round(amount).toLocaleString("en-IN")}`;
}

export function exportScenarioPdf(
  estimate: EstimateResponse,
  shareUrl?: string
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band (Architectural Blueprint Teal)
  doc.setFillColor(15, 92, 110);
  doc.rect(0, 0, pageWidth, 34, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CLOUDWISE ADVISORY REPORT", 14, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    "ABES Cloud Hackathon 2026  ·  Problem 2  ·  Simulated ABES Cloud Rate Card",
    14,
    21
  );
  doc.text(`Scenario: ${estimate.workload.name}`, 14, 27);
  doc.text(
    `Generated: ${new Date(estimate.generatedAt).toLocaleString("en-IN")}`,
    pageWidth - 14,
    27,
    { align: "right" }
  );

  // Executive Recommendation Box
  doc.setFillColor(247, 245, 240);
  doc.setDrawColor(216, 210, 198);
  doc.roundedRect(14, 42, pageWidth - 28, 30, 2, 2, "FD");

  doc.setTextColor(15, 92, 110);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    `RECOMMENDED: ${estimate.recommendation.serviceModel}  ·  ${estimate.recommendation.deploymentModel} Cloud`,
    18,
    50
  );

  doc.setTextColor(30, 42, 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  const wrappedSummary = doc.splitTextToSize(
    `${estimate.recommendation.serviceReason} ${estimate.recommendation.deploymentReason}`,
    pageWidth - 36
  );
  doc.text(wrappedSummary.slice(0, 4), 18, 56.5);

  // Workload & System Parameters Snapshot
  autoTable(doc, {
    startY: 78,
    head: [["Workload Metric", "Value", "System Parameter", "Value"]],
    body: [
      [
        "Active Users",
        estimate.workload.users.toLocaleString("en-IN"),
        "Target Utilisation",
        `${Math.round(estimate.parameters.targetUtilisation * 100)}%${estimate.parameters.isModifiedFromOfficial ? " (What-If)" : " (Official)"}`,
      ],
      [
        "Peak / Avg Traffic",
        `${estimate.trafficStats.peakRps} / ${estimate.trafficStats.avgRps.toFixed(1)} req/s`,
        "Minimum Instances",
        `${estimate.parameters.minInstances}`,
      ],
      [
        "Storage / Data Out",
        `${estimate.workload.storageGb} GB / ${estimate.workload.dataOutGb} GB`,
        "Scale-Up Delay",
        `${estimate.parameters.scaleUpDelayHours} hr`,
      ],
      [
        "OS Control / Campus Data",
        `${estimate.workload.needsOsControl ? "Yes" : "No"} / ${estimate.workload.dataMustStayOnCampus ? "Yes" : "No"}`,
        "Billing Period",
        `${estimate.parameters.daysPerMonth} days (${estimate.parameters.hoursPerMonth} hrs)`,
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [20, 33, 43], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2, textColor: [30, 42, 52] },
    margin: { left: 14, right: 14 },
  });

  // Monthly Cost Comparison Table
  const costStartY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(20, 33, 43);
  doc.text("1. Monthly Cost Comparison (30-Day Month, Separate Components)", 14, costStartY);

  autoTable(doc, {
    startY: costStartY + 3,
    head: [
      [
        "Option",
        "Sizing",
        "Compute",
        "Storage",
        "Egress",
        "Total / Mo",
      ],
    ],
    body: estimate.costBreakdown.map((item) => [
      `${item.shortLabel}${item.isCheapest ? " ★" : ""}`,
      item.instancesSummary,
      pdfInr(item.computeInr),
      pdfInr(item.storageInr),
      pdfInr(item.transferInr),
      pdfInr(item.totalInr),
    ]),
    theme: "striped",
    headStyles: { fillColor: [15, 92, 110], fontSize: 8.2 },
    bodyStyles: { fontSize: 8, textColor: [30, 42, 52] },
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right", fontStyle: "bold" },
    },
    margin: { left: 14, right: 14 },
  });

  // Elasticity & Bonus Highlights
  const elasticY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("2. Elasticity Simulator & Bonus Analysis", 14, elasticY);

  const iaasSim = estimate.elasticityIaas;
  const breachList =
    iaasSim.slaBreachHours.length > 0
      ? iaasSim.slaBreachHours.map((h) => formatHour(h)).join(", ")
      : "None";

  autoTable(doc, {
    startY: elasticY + 3,
    head: [["Metric", "Result"]],
    body: [
      [
        "Selected IaaS Engine",
        `${iaasSim.engineLabel} (Peak ${iaasSim.peakInstances} VMs)`,
      ],
      [
        "Over-Provisioning Waste (Fixed Peak vs Elastic)",
        formatPercent(iaasSim.overProvisioningWastePct),
      ],
      [
        "Monthly Compute Saved by Elastic Scaling",
        `${pdfInr(iaasSim.moneySavedByScalingInr)} (${formatPercent(iaasSim.moneySavedByScalingPct)})`,
      ],
      [
        "SLA Breach Hours (Due to Scale-Up Delay)",
        `${iaasSim.breachCount} hr(s): ${breachList}`,
      ],
      [
        "Mixed Plan Optimal Split (Reserved + Burst)",
        `${estimate.mixedPlan.optimalReservedInstances} base reserved + on-demand peak (${pdfInr(estimate.mixedPlan.optimalComputeInr)}/mo compute)`,
      ],
      [
        "On-Premise Break-Even Analysis",
        estimate.breakEven.breakEvenMonthVsBestCloud
          ? `Breaks even at Month ${estimate.breakEven.breakEvenMonthVsBestCloud} vs ${estimate.breakEven.bestCloudOptionLabel}`
          : `Cloud (${estimate.breakEven.bestCloudOptionLabel}) remains cheaper across ${estimate.breakEven.horizonMonths} months`,
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [20, 33, 43], fontSize: 8.2 },
    bodyStyles: { fontSize: 8, textColor: [30, 42, 52] },
    margin: { left: 14, right: 14 },
  });

  // Page 2: 24-Hour Elasticity Schedule Table
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 92, 110);
  doc.text(
    `3. 24-Hour Elasticity Schedule — ${iaasSim.engineLabel}`,
    14,
    18
  );

  autoTable(doc, {
    startY: 22,
    head: [
      [
        "Hour",
        "Traffic (req/s)",
        "Required",
        "Serving",
        "Fixed Peak",
        "SLA Status",
        "Cost (INR)",
      ],
    ],
    body: iaasSim.hourly.map((h) => [
      h.hourLabel,
      String(h.rps),
      String(h.requiredInstances),
      String(h.servingInstances),
      String(h.fixedPeakInstances),
      h.isSlaBreach
        ? h.breachSeverity === "critical"
          ? `CRITICAL (-${h.breachGapInstances})`
          : `BREACH (-${h.breachGapInstances})`
        : "OK",
      formatInr(h.hourlyCostInr).replace("₹", ""),
    ]),
    theme: "striped",
    headStyles: { fillColor: [15, 92, 110], fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 5) {
        const text = String(data.cell.raw);
        if (text.includes("CRITICAL") || text.includes("BREACH")) {
          data.cell.styles.textColor = [200, 75, 49];
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
    margin: { left: 14, right: 14 },
  });

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 110, 120);
  doc.text(
    "All costs are simulated from the fictional ABES Cloud rate card. Nothing is actually billed.",
    14,
    footerY
  );
  if (shareUrl) {
    doc.text(`Share URL: ${shareUrl}`, pageWidth - 14, footerY, {
      align: "right",
    });
  }

  const safeSlug = estimate.workload.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  doc.save(`cloudwise-report-${safeSlug || "scenario"}.pdf`);
}
