export const CATEGORIES = ["Harassment", "Discrimination", "Corruption", "Fraud", "Safety Violations", "Data Breaches", "Other"];
export const PRIORITIES = ["Unassessed", "Low", "Medium", "High", "Critical"];
export const EXTERNAL_STATUSES = ["Received", "In Review", "Update Available", "Closed"];

export const STAGES = [
  { name: "Intake Triage", external: "Received" },
  { name: "Investigator Assigned", external: "In Review" },
  { name: "Witness Interviews", external: "In Review" },
  { name: "Evidence Review", external: "In Review" },
  { name: "Sanctions / Final Report", external: "Update Available" },
  { name: "Resolved & Closed", external: "Closed" },
];
export const stageToExternal = (name) => STAGES.find((s) => s.name === name)?.external || "Received";

export const DEMO_CASES = [
  {
    label: "Case A · Harassment",
    caseId: "SR-8M4K-2P9Q-7XRT-H3VN-5WJD-QC6B-T7ZA",
    passcode: "V9K2M-4TQ8R-ZP3WX-7HN5C-J2B6Y-8RM4D",
    note: "3 messages incl. a long ICC reply",
  },
  {
    label: "Case B · Fraud",
    caseId: "SR-3JFD-6QAW-9MZC-2KTP-8YHE-4RNV-K5MX",
    passcode: "M7X3P-2QK9T-W5RZ4-H8NC6-B3JV7-Y2DF9",
    note: "Empty thread, zero messages",
  },
];

export const DEMO_ICC = {
  investigator: { username: "icc.investigator", password: "Investigate@QuadraX2026" },
  admin: { username: "icc.admin", password: "Admin@QuadraX2026" },
};

export const STATUS_STYLE = {
  Received: "border-slate-500/40 text-slate-200 bg-slate-500/10",
  "In Review": "border-cyan/40 text-cyan bg-cyan/10",
  "Update Available": "border-amber-400/50 text-amber-300 bg-amber-400/10",
  Closed: "border-teal/40 text-teal bg-teal/10",
};

export const TEAM = ["Manashree Patil", "Anshul Pal", "Namrata Yadav", "Ayushi Maurya"];
