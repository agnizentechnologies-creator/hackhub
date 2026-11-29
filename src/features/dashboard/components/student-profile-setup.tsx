import * as React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { AlertCircle, ArrowRight, GraduationCap } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { zodResolver } from "@/lib/zod-resolver";
import {
  ACADEMIC_YEARS,
  YEAR_SEMESTERS,
  type AcademicYear,
  type Semester,
  type StudentProfile,
  type StudentProfileInput,
} from "@/types/academic";
import {
  DEPARTMENT_SELECT_OPTIONS,
  isValidDepartmentId,
  type DepartmentId,
} from "@/features/departments";

const profileSetupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, "Full name is required.")
      .min(2, "Enter your full name."),
    registerNumber: z
      .string()
      .trim()
      .min(1, "Register number is required.")
      .min(3, "Enter a valid register number."),
    collegeEmail: z
      .string()
      .trim()
      .min(1, "College email is required.")
      .email("Enter a valid college email address."),
    departmentId: z
      .string()
      .min(1, "Select your department.")
      .refine((val): boolean => isValidDepartmentId(val), "Select a supported department."),
    academicYear: z
      .string()
      .min(1, "Select your academic year."),
    semester: z
      .string()
      .min(1, "Select your current semester."),
  })
  .superRefine((data, ctx) => {
    if (!(ACADEMIC_YEARS as readonly string[]).includes(data.academicYear)) {
      ctx.addIssue({
        code: "custom",
        path: ["academicYear"],
        message: "Select a valid academic year.",
      });
      return;
    }

    const validSemesters = YEAR_SEMESTERS[data.academicYear as AcademicYear];
    if (!(validSemesters as readonly string[]).includes(data.semester)) {
      ctx.addIssue({
        code: "custom",
        path: ["semester"],
        message: `Select a valid semester for ${data.academicYear}.`,
      });
    }
  });

type ProfileSetupForm = z.infer<typeof profileSetupSchema>;

export interface StudentProfileSetupProps {
  initialEmail?: string;
  initialProfile?: StudentProfile | null;
  mode?: "onboarding" | "edit";
  onComplete: (profile: StudentProfileInput) => Promise<void> | void;
  onCancel?: () => void;
}

/**
 * Student academic profile setup form.
 * Uses the centralized department registry (Biomedical Engineering / Biotechnology).
 */
export function StudentProfileSetup({
  initialEmail = "",
  initialProfile = null,
  mode = "onboarding",
  onComplete,
  onCancel,
}: StudentProfileSetupProps) {
  const [formError, setFormError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProfileSetupForm>({
    defaultValues: {
      fullName: initialProfile?.fullName ?? "",
      registerNumber: initialProfile?.registerNumber ?? "",
      collegeEmail: initialProfile?.collegeEmail ?? initialEmail,
      departmentId: initialProfile?.departmentId ?? "",
      academicYear: initialProfile?.academicYear ?? "",
      semester: initialProfile?.semester ?? "",
    },
    resolver: zodResolver(profileSetupSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const selectedYear = watch("academicYear");
  const selectedSemester = watch("semester");
  const selectedDepartmentId = watch("departmentId");

  const availableSemesters = React.useMemo(() => {
    if ((ACADEMIC_YEARS as readonly string[]).includes(selectedYear)) {
      return YEAR_SEMESTERS[selectedYear as AcademicYear];
    }
    return [];
  }, [selectedYear]);

  const handleYearChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextYear = event.target.value;

    if ((ACADEMIC_YEARS as readonly string[]).includes(nextYear)) {
      const nextSemesters = YEAR_SEMESTERS[nextYear as AcademicYear] as readonly string[];
      if (!nextSemesters.includes(selectedSemester)) {
        setValue("semester", "", { shouldValidate: false });
      }
    } else {
      setValue("semester", "", { shouldValidate: false });
    }
  };

  const onValidSubmit = async (data: ProfileSetupForm) => {
    setFormError(null);
    try {
      await onComplete({
        fullName: data.fullName.trim(),
        registerNumber: data.registerNumber.trim().toUpperCase(),
        collegeEmail: data.collegeEmail.trim().toLowerCase(),
        departmentId: data.departmentId as DepartmentId,
        academicYear: data.academicYear as AcademicYear,
        semester: data.semester as Semester,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save student profile.",
      );
    }
  };

  const onInvalidSubmit = () => {
    setFormError("Please complete all required academic fields before continuing.");
  };

  const isOnboarding = mode === "onboarding";

  return (
    <section className="mx-auto max-w-2xl py-2 sm:py-6">
      <Card padding="none" className="overflow-hidden">
        <CardHeader className="px-6 pt-7 pb-6 sm:px-8 border-b border-border bg-surface">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-secondary-text mb-2">
            <GraduationCap className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            {isOnboarding ? "Academic Onboarding" : "Student Profile"}
          </div>
          <CardTitle className="text-xl sm:text-2xl">
            {isOnboarding ? "Complete your student profile" : "Update your student profile"}
          </CardTitle>
          <CardDescription className="text-sm sm:text-base">
            {isOnboarding
              ? "Set up your academic profile to personalize your HackHub Campus experience."
              : "Keep your academic department, year, and semester details up to date."}
          </CardDescription>
        </CardHeader>

        <CardContent className="mt-0 px-6 py-6 sm:px-8">
          <form
            onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)}
            className="space-y-6"
            noValidate
          >
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Input
                label="Full Name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Ananya Sharma"
                required
                {...register("fullName")}
                error={errors.fullName?.message}
              />

              <Input
                label="Register Number"
                type="text"
                placeholder="e.g. 22BME1042"
                required
                disabled={!isOnboarding}
                helperText={!isOnboarding ? "Register number cannot be changed." : undefined}
                {...register("registerNumber")}
                error={errors.registerNumber?.message}
              />

              <Input
                label="College Email"
                type="email"
                autoComplete="email"
                placeholder="student@university.edu"
                required
                disabled={!isOnboarding}
                helperText={!isOnboarding ? "College email cannot be changed." : undefined}
                {...register("collegeEmail")}
                error={errors.collegeEmail?.message}
              />

              <Select
                label="Department"
                required
                placeholder="Select department"
                disabled={!isOnboarding}
                helperText={!isOnboarding ? "Department assignment is locked." : undefined}
                options={DEPARTMENT_SELECT_OPTIONS}
                value={selectedDepartmentId}
                {...register("departmentId")}
                error={errors.departmentId?.message}
              />

              <Select
                label="Academic Year"
                required
                placeholder="Select academic year"
                disabled={!isOnboarding}
                helperText={!isOnboarding ? "Academic year is managed by your department." : undefined}
                options={ACADEMIC_YEARS}
                value={selectedYear}
                {...register("academicYear", { onChange: handleYearChange })}
                error={errors.academicYear?.message}
              />

              <Select
                label="Current Semester"
                required
                placeholder={
                  selectedYear ? "Select current semester" : "Select academic year first"
                }
                options={availableSemesters}
                value={selectedSemester}
                disabled={!isOnboarding || availableSemesters.length === 0}
                {...register("semester")}
                error={errors.semester?.message}
                helperText={
                  !isOnboarding
                    ? "Current semester is managed by your department."
                    : selectedYear && !errors.semester
                    ? `Available options for ${selectedYear}.`
                    : undefined
                }
              />
            </div>

            <div className="border-t border-border pt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-secondary-text">
                Changes are saved to your student profile.
              </p>
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
                {onCancel && (
                  <Button type="button" variant="secondary" onClick={onCancel}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" isLoading={isSubmitting}>
                  Save and Continue
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
