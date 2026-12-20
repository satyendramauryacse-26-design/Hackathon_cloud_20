import type { WorkloadTemplate } from "@/lib/types";

export const WORKLOAD_TEMPLATES: WorkloadTemplate[] = [
  {
    id: "college-erp",
    name: "ABES College ERP",
    badge: "Campus · Hybrid",
    tagline: "Attendance at 9 AM, grading spikes at 4 PM, sensitive student records",
    workload: {
      name: "ABES College ERP",
      description:
        "Attendance, timetable, internal marks, and fee portal serving students and faculty with peak morning and afternoon bursts.",
      users: 2800,
      hourlyRps: [
        12, 8, 6, 5, 8, 22, 55, 110, 290, 340, 260, 220, 180, 250, 310, 380,
        290, 195, 140, 115, 95, 70, 45, 22,
      ],
      storageGb: 850,
      dataOutGb: 420,
      needsOsControl: false,
      dataMustStayOnCampus: true,
      sharedWithPartnerInstitutions: false,
      preferredVmSize: "auto",
    },
  },
  {
    id: "food-delivery",
    name: "Campus Food Delivery",
    badge: "Spiky · PaaS",
    tagline: "Sharp lunch (1 PM) and late-night hostel dinner (9–11 PM) rushes",
    workload: {
      name: "Campus Food Delivery",
      description:
        "ABES incubation startup connecting hostel students to Ghaziabad cloud kitchens with extreme mealtime demand spikes.",
      users: 1500,
      hourlyRps: [
        95, 45, 20, 10, 8, 12, 28, 60, 85, 75, 90, 180, 390, 460, 210, 120,
        135, 190, 340, 520, 490, 380, 260, 160,
      ],
      storageGb: 240,
      dataOutGb: 680,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithPartnerInstitutions: false,
      preferredVmSize: "auto",
    },
  },
  {
    id: "hackathon-portal",
    name: "Hackathon Result Portal",
    badge: "Extreme Spike · OS",
    tagline: "Near-zero idle load punctuated by a massive 6 PM submission flood",
    workload: {
      name: "Hackathon Result Portal",
      description:
        "Judge scoring engine with custom Docker sandboxes and abrupt deadline-hour traffic surge.",
      users: 950,
      hourlyRps: [
        20, 15, 10, 8, 8, 12, 20, 35, 65, 80, 95, 110, 130, 155, 190, 260,
        420, 680, 740, 310, 120, 65, 40, 25,
      ],
      storageGb: 500,
      dataOutGb: 950,
      needsOsControl: true,
      dataMustStayOnCampus: false,
      sharedWithPartnerInstitutions: false,
      preferredVmSize: "auto",
    },
  },
  {
    id: "incubation-crm",
    name: "Startup Internal CRM",
    badge: "Small Team · SaaS",
    tagline: "Small office team with steady 9-to-6 usage and no custom infra",
    workload: {
      name: "Startup Internal CRM",
      description:
        "Lead tracking and billing workspace for a 22-person ABES incubation team.",
      users: 22,
      hourlyRps: [
        2, 1, 1, 1, 1, 2, 4, 8, 18, 28, 34, 32, 22, 30, 35, 32, 26, 18, 10, 6,
        4, 3, 2, 2,
      ],
      storageGb: 60,
      dataOutGb: 45,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithPartnerInstitutions: false,
      preferredVmSize: "auto",
    },
  },
  {
    id: "aktu-library",
    name: "AKTU Shared Digital Library",
    badge: "Consortium · Community",
    tagline: "Shared exam archive across partner colleges in Ghaziabad/Noida",
    workload: {
      name: "AKTU Shared Digital Library",
      description:
        "Inter-college repository for lecture notes, question banks, and lab manuals governed jointly by partner institutes.",
      users: 4200,
      hourlyRps: [
        65, 40, 28, 20, 18, 24, 48, 95, 160, 210, 230, 215, 195, 220, 245, 260,
        255, 240, 260, 275, 250, 190, 130, 90,
      ],
      storageGb: 1600,
      dataOutGb: 1200,
      needsOsControl: false,
      dataMustStayOnCampus: true,
      sharedWithPartnerInstitutions: true,
      preferredVmSize: "auto",
    },
  },
];

export const DEFAULT_WORKLOAD = WORKLOAD_TEMPLATES[1].workload;
