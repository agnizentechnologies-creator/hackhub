import type { ColorVariant } from "@/types";

export const PPT_STATUS_OPTIONS = [
  {
    value: "submitted",
    label: "Yes, PPT Submitted",
    shortLabel: "PPT Submitted",
    description: "Presentation deck is finalized and submitted.",
  },
  {
    value: "in_progress",
    label: "Preparing PPT",
    shortLabel: "In Progress",
    description: "Slides or pitch deck are currently being worked on.",
  },
  {
    value: "not_submitted",
    label: "No, Not Submitted Yet",
    shortLabel: "Not Submitted",
    description: "PPT submission has not started or is pending.",
  },
] as const;

export type PptStatus = (typeof PPT_STATUS_OPTIONS)[number]["value"];

export const PROJECT_STAGE_OPTIONS = [
  { value: "ideation", label: "Ideation & Problem Discovery" },
  { value: "research_planning", label: "Research & Architecture Planning" },
  { value: "ppt_design", label: "PPT & Pitch Deck Preparation" },
  { value: "development", label: "Prototype / Coding in Progress" },
  { value: "testing", label: "Testing & Integration" },
  { value: "ready_for_demo", label: "Ready for Demo / Presentation" },
  { value: "completed", label: "Completed & Submitted" },
  { value: "blocked", label: "Blocked / Need Guide Support" },
] as const;

export type ProjectStage = (typeof PROJECT_STAGE_OPTIONS)[number]["value"];

export const PPT_STATUS_BADGE_VARIANT: Record<PptStatus, ColorVariant> = {
  submitted: "success",
  in_progress: "warning",
  not_submitted: "danger",
};

export const PROJECT_STAGE_BADGE_VARIANT: Record<ProjectStage, ColorVariant> = {
  ideation: "default",
  research_planning: "primary",
  ppt_design: "violet",
  development: "primary",
  testing: "warning",
  ready_for_demo: "success",
  completed: "success",
  blocked: "danger",
};

export interface DailyCheckinRecord {
  id: string;
  hackathonId: string;
  hackathonTitle: string;
  teamId: string | null;
  teamName: string | null;
  soloStudentId: string | null;
  submittedBy: string;
  submittedByName: string;
  updatedBy: string | null;
  updatedByName: string | null;
  department: string;
  checkinDate: string;
  pptStatus: PptStatus;
  projectStage: ProjectStage | null;
  writtenStatement: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDailyCheckinRecord extends DailyCheckinRecord {
  studentName: string;
  registerNumber: string;
  studentUid: string;
  academicYear: number;
  semester: number;
}

export interface UpsertDailyCheckinInput {
  hackathonId: string;
  checkinDate: string;
  pptStatus: PptStatus;
  projectStage?: ProjectStage | null;
  writtenStatement?: string | null;
}
