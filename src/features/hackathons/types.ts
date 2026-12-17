import type { AcademicYear } from "@/types/academic";
import type { DepartmentId } from "@/features/departments";

/**
 * HackHub Campus — Competition & Publishing Domain Types
 * Extensible schema designed to map directly to Supabase tables with department-scoped RLS.
 */

export const COMPETITION_CATEGORIES = [
  "Hackathon",
  "Ideathon",
  "Coding Challenge",
  "Innovation",
  "AI Challenge",
  "Case Study",
  "Other",
] as const;

export type CompetitionCategory = (typeof COMPETITION_CATEGORIES)[number] | (string & {});

export const COMPETITION_TYPES = [
  "Hackathon",
  "Ideathon",
  "Case Study",
  "Coding Challenge",
  "Innovation Challenge",
  "Other",
] as const;

export type CompetitionType = (typeof COMPETITION_TYPES)[number] | (string & {});

export const COMPETITION_MODES = ["Online", "Offline", "Hybrid"] as const;
export type CompetitionMode = (typeof COMPETITION_MODES)[number];

export const TEAM_PARTICIPATION_OPTIONS = ["Solo", "Team"] as const;
export type TeamParticipation = (typeof TEAM_PARTICIPATION_OPTIONS)[number];

export const HACKATHON_STATUSES = [
  "Draft",
  "Published",
  "Registration Closed",
  "Completed",
  "Archived",
] as const;
export type HackathonStatus = (typeof HACKATHON_STATUSES)[number];

export const COMPETITION_SORT_OPTIONS = [
  { value: "recent", label: "Recently added" },
  { value: "deadline", label: "Deadline approaching" },
  { value: "eventDate", label: "Event date" },
  { value: "alphabetical", label: "Alphabetical" },
] as const;

export type CompetitionSortOption = (typeof COMPETITION_SORT_OPTIONS)[number]["value"];

export interface HackathonLocation {
  locationName?: string;
  city?: string;
  state?: string;
}

export interface Hackathon {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  category: CompetitionCategory;
  organizer: string;
  organizerLogoUrl?: string;
  competitionType: CompetitionType;
  mode: CompetitionMode;
  location: HackathonLocation;
  locationName?: string;
  city?: string;
  state?: string;
  isRemote?: boolean;
  registrationStart: string;
  registrationDeadline: string;
  eventStartDate: string;
  eventEndDate: string;
  teamParticipation: TeamParticipation;
  minTeamSize: number;
  maxTeamSize: number;
  teamSizeLabel: string;
  prizePool?: string;
  prizeDetails?: string;
  eventUrl?: string | null;
  registrationUrl?: string | null;
  /** Immutable department ownership assigned from the creating admin's session. */
  departmentId: DepartmentId;
  openToAllDepartmentStudents: boolean;
  eligibleYears: AcademicYear[];
  eligibleSemesters: string[];
  status: HackathonStatus;
  featured?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HackathonWriteInput {
  title: string;
  shortDescription?: string;
  description: string;
  category: CompetitionCategory;
  organizer: string;
  competitionType?: CompetitionType;
  mode: CompetitionMode;
  locationName?: string;
  city?: string;
  state?: string;
  registrationStart: string;
  registrationDeadline: string;
  eventStartDate: string;
  eventEndDate: string;
  teamParticipation: TeamParticipation;
  minTeamSize: number;
  maxTeamSize: number;
  prizePool?: string;
  prizeDetails?: string;
  eventUrl?: string | null;
  registrationUrl?: string | null;
  openToAllDepartmentStudents: boolean;
  eligibleYears: AcademicYear[];
  eligibleSemesters: string[];
  status: Extract<HackathonStatus, "Draft" | "Published">;
}

export interface HackathonFilters {
  search: string;
  category: string;
  city: string;
  state: string;
  remoteOnly: boolean;
  competitionTypes: string[];
  modes: string[];
  teamSizes: string[];
  organizer: string;
  statuses: string[];
  sortBy: CompetitionSortOption;
}

export const INITIAL_HACKATHON_FILTERS: HackathonFilters = {
  search: "",
  category: "all",
  city: "",
  state: "",
  remoteOnly: false,
  competitionTypes: [],
  modes: [],
  teamSizes: [],
  organizer: "",
  statuses: [],
  sortBy: "recent",
};

export const REGISTRATION_STATUSES = [
  "registered",
  "pending",
  "waitlisted",
  "cancelled",
  "completed",
] as const;

export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export interface ProjectGuide {
  id: string;
  department: string;
  fullName: string;
  designation: string | null;
  email: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectGuideWriteInput {
  fullName: string;
  designation?: string;
  email?: string;
}

export interface RegistrationProjectGuideSummary {
  id: string;
  fullName: string;
  designation: string | null;
}

/**
 * Formats a Project Guide option label with optional designation.
 */
export function formatProjectGuideOptionLabel(guide: {
  fullName: string;
  designation?: string | null;
}): string {
  return guide.designation
    ? `${guide.fullName} (${guide.designation})`
    : guide.fullName;
}

export interface SavedHackathonRecord {
  id: string;
  studentId: string;
  hackathonId: string;
  createdAt: string;
}

export interface HackathonRegistrationRecord {
  id: string;
  studentId: string;
  hackathonId: string;
  registrationStatus: RegistrationStatus;
  teamName: string | null;
  projectGuideId: string | null;
  projectGuide: RegistrationProjectGuideSummary | null;
  academicYearSnapshot: number;
  semesterSnapshot: number;
  departmentSnapshot: string;
  registeredAt: string;
  updatedAt: string;
  hackathon?: {
    id: string;
    title: string;
    registrationStart?: string;
    registrationDeadline: string;
    eventStartDate: string;
    eventEndDate: string;
    minTeamSize?: number;
    maxTeamSize?: number;
    mode: CompetitionMode;
    status: HackathonStatus;
  } | null;
}

export interface AdminRegistrationRecord {
  id: string;
  studentId: string;
  hackathonId: string;
  registrationStatus: RegistrationStatus;
  teamName: string | null;
  projectGuideId: string | null;
  projectGuide: RegistrationProjectGuideSummary | null;
  academicYearSnapshot: number;
  semesterSnapshot: number;
  departmentSnapshot: string;
  registeredAt: string;
  updatedAt: string;
  student: {
    id: string;
    studentUid: string;
    fullName: string;
    registerNumber: string;
    collegeEmail: string;
    department: string;
  } | null;
  hackathon: {
    id: string;
    title: string;
    department: string;
    registrationStart?: string;
    registrationDeadline: string;
    eventStartDate: string;
    eventEndDate: string;
    minTeamSize?: number;
    maxTeamSize?: number;
    mode: CompetitionMode;
    status: HackathonStatus;
  } | null;
}
