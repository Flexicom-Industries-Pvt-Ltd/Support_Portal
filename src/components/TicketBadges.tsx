import React from "react";

export function statusPillClass(status: string): string {
  switch (status) {
    case "OPEN":
      return "bg-[#E1F3FE] text-[#1F6C9F] border-[#C5E5FA]";
    case "IN_PROGRESS":
      return "bg-[#EEEDF9] text-[#4338CA] border-[#DAD7F4]";
    case "WAITING_ON_USER":
      return "bg-[#FBF3DB] text-[#956400] border-[#F3E2B3]";
    case "RESOLVED":
      return "bg-[#EDF3EC] text-[#346538] border-[#CFE2CD]";
    case "CLOSED":
      return "bg-[#F3F3F1] text-[#6E6E6A] border-[#E5E5E2]";
    default:
      return "bg-[#F3F3F1] text-[#6E6E6A] border-[#E5E5E2]";
  }
}

export function statusDotClass(status: string): string {
  switch (status) {
    case "OPEN":
      return "bg-[#0284C7]";
    case "IN_PROGRESS":
      return "bg-[#4F46E5]";
    case "WAITING_ON_USER":
      return "bg-[#D97706]";
    case "RESOLVED":
      return "bg-[#2E7D32]";
    case "CLOSED":
      return "bg-[#8A8A85]";
    default:
      return "bg-[#8A8A85]";
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case "IN_PROGRESS":
      return "In Progress";
    case "WAITING_ON_USER":
      return "Waiting User";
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
      return "bg-[#FDEBEC] text-[#9F2F2D] border-[#F9D0D2]";
    case "HIGH":
      return "bg-[#FDF2E4] text-[#A24B05] border-[#F8DFC1]";
    case "MEDIUM":
      return "bg-[#F4F4F2] text-[#37352F] border-[#E6E6E2]";
    case "LOW":
      return "bg-[#FBFBFA] text-[#787774] border-[#EAEAEA]";
    default:
      return "bg-[#F4F4F2] text-[#37352F] border-[#E6E6E2]";
  }
}

export function priorityDotClass(priority: string): string {
  switch (priority) {
    case "URGENT":
      return "bg-[#D14343]";
    case "HIGH":
      return "bg-[#D97706]";
    case "MEDIUM":
      return "bg-[#787774]";
    case "LOW":
      return "bg-[#B8B8B3]";
    default:
      return "bg-[#B8B8B3]";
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

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
