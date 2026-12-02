import type { DepartmentId, DepartmentName } from "@/features/departments";

/**
 * HackHub Campus — Core Academic & Student Profile Types
 */

export const ACADEMIC_YEARS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
] as const;

export type AcademicYear = (typeof ACADEMIC_YEARS)[number];

export const ALL_SEMESTERS = [
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8",
] as const;

export type Semester = (typeof ALL_SEMESTERS)[number];

export const YEAR_SEMESTERS: Record<AcademicYear, readonly Semester[]> = {
  "1st Year": ["Semester 1", "Semester 2"],
  "2nd Year": ["Semester 3", "Semester 4"],
  "3rd Year": ["Semester 5", "Semester 6"],
  "4th Year": ["Semester 7", "Semester 8"],
};

export type AppRole = "student" | "department-admin";

export interface StudentProfile {
  id: string;
  studentUid: string;
  fullName: string;
  registerNumber: string;
  collegeEmail: string;
  departmentId: DepartmentId;
  department: DepartmentName;
  academicYear: AcademicYear;
  semester: Semester;
  updatedAt: string;
}

export interface StudentProfileInput {
  fullName: string;
  registerNumber: string;
  collegeEmail: string;
  departmentId: DepartmentId;
  academicYear: AcademicYear;
  semester: Semester;
}
