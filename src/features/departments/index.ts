/**
 * HackHub Campus — Centralized Department Registry & Access Types
 * Single source of truth for department identity across student onboarding,
 * admin provisioning, hackathon ownership, visibility, and analytics.
 *
 * Add new departments to `DEPARTMENTS` as the campus rollout expands.
 */

export const DEPARTMENTS = [
  {
    id: "biomedical-engineering",
    name: "Biomedical Engineering",
    code: "BME",
  },
  {
    id: "biotechnology",
    name: "Biotechnology",
    code: "BT",
  },
] as const;

export type Department = (typeof DEPARTMENTS)[number];
export type DepartmentId = Department["id"];
export type DepartmentName = Department["name"];

export const DEPARTMENT_IDS: readonly DepartmentId[] = DEPARTMENTS.map(
  (dept) => dept.id,
);

export const DEPARTMENT_NAMES: readonly DepartmentName[] = DEPARTMENTS.map(
  (dept) => dept.name,
);

export const DEPARTMENT_SELECT_OPTIONS: ReadonlyArray<{
  value: DepartmentId;
  label: DepartmentName;
}> = DEPARTMENTS.map((dept) => ({
  value: dept.id,
  label: dept.name,
}));

export function isValidDepartmentId(value: string | null | undefined): value is DepartmentId {
  if (!value) return false;
  return (DEPARTMENT_IDS as readonly string[]).includes(value);
}

export function getDepartmentById(
  id: string | null | undefined,
): Department | null {
  if (!id) return null;
  return DEPARTMENTS.find((dept) => dept.id === id) ?? null;
}

export function getDepartmentByName(
  name: string | null | undefined,
): Department | null {
  if (!name) return null;
  const normalized = name.trim().toLowerCase();
  return (
    DEPARTMENTS.find((dept) => dept.name.toLowerCase() === normalized) ?? null
  );
}

export function resolveDepartmentId(
  idOrName: string | null | undefined,
): DepartmentId | null {
  if (!idOrName) return null;
  if (isValidDepartmentId(idOrName)) return idOrName;
  return getDepartmentByName(idOrName)?.id ?? null;
}

/**
 * Department-scoped evaluation & internal rating type architecture.
 * Enforces strict department ownership so future evaluation features align with
 * Supabase RLS (`department_id = auth.jwt() ->> 'department_id'`).
 */
export interface DepartmentEvaluationRecord {
  id: string;
  hackathonId: string;
  departmentId: DepartmentId;
  evaluatorAdminId: string;
  visibility: "admin-internal";
  createdAt: string;
}
