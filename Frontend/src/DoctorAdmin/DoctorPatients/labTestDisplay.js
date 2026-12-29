const WAITING_REPORT_STATUSES = new Set([
  "Assigned",
  "Accepted",
  "Sample Collected",
  "Processing",
  "Completed",
]);

export function getLabTestDisplayStatus(status) {
  if (WAITING_REPORT_STATUSES.has(status)) return "Waiting for Lab Result";
  if (status === "Report Uploaded") return "Report Uploaded";
  if (status === "Reviewed by Doctor") return "Reviewed by Doctor";
  return status || "Unknown";
}

export function getLabTestStatusClass(status) {
  if (WAITING_REPORT_STATUSES.has(status)) return "border-amber-200 bg-amber-50 text-amber-800";
  if (status === "Report Uploaded") return "border-violet-200 bg-violet-50 text-violet-800";
  if (status === "Reviewed by Doctor") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "Rejected" || status === "Cancelled") return "border-red-200 bg-red-50 text-red-800";
  return "border-slate-200 bg-slate-50 text-slate-700";
}
