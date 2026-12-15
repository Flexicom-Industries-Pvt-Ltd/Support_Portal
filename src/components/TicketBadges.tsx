import React from "react";

export function statusPillClass(status: string): string {
  switch (status) {
    case "OPEN":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "IN_PROGRESS":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "WAITING_ON_USER":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "RESOLVED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "CLOSED":
      return "bg-slate-100 text-slate-600 border-slate-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case "IN_PROGRESS":
      return "In Progress";
    case "WAITING_ON_USER":
      return "Waiting on User";
    case "OPEN":
      return "Open";
    case "RESOLVED":
      return "Resolved";
    case "CLOSED":
      return "Closed";
    default:
      return status;
  }
}

export function priorityPillClass(priority: string): string {
  switch (priority) {
    case "URGENT":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "HIGH":
      return "bg-orange-50 text-orange-700 border-orange-200";
    case "MEDIUM":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "LOW":
      return "bg-slate-50 text-slate-500 border-slate-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export function categoryLabel(cat: string): string {
  switch (cat) {
    case "LOGIN_ACCESS":
      return "Login & Access";
    case "ERP_BUG":
      return "ERP Bug / Error";
    case "HARDWARE_BIOMETRIC":
      return "Hardware / Biometric";
    case "NETWORK_SYNC":
      return "Network & Sync";
    case "MASTER_DATA":
      return "Master Data";
    case "FEATURE_REQUEST":
      return "Enhancement";
    default:
      return "General";
  }
}
