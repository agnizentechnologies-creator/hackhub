/*
  HackHub Campus — Global TypeScript types.
  Kept minimal in Phase 01; feature domains add their own types as they are built.
*/

export type ViewState = "idle" | "loading" | "success" | "error";

export type ColorVariant =
  | "default"
  | "primary"
  | "violet"
  | "success"
  | "warning"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
}

export interface ApiError {
  message: string;
  status?: number;
  code?: string;
}

export interface ToastItem {
  id: string;
  title?: string;
  description?: string;
  variant?: ColorVariant;
  duration?: number;
}

export type Direction = "ltr" | "rtl";

export interface Breakpoint {
  value: string;
  label: string;
}

export const breakpoints: Breakpoint[] = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
  { value: "xl", label: "Extra Large" },
];

export const APP_NAME = "HackHub Campus";
