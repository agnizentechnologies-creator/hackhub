import * as React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { AlertCircle, Eye, Lock, Send, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ModalShell } from "@/components/ui/modal-shell";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ACADEMIC_YEARS,
  YEAR_SEMESTERS,
  type AcademicYear,
} from "@/types/academic";
import { getDepartmentById, type Department } from "@/features/departments";
import { HackathonCard } from "@/features/hackathons/components/hackathon-card";
import {
  COMPETITION_CATEGORIES,
  COMPETITION_MODES,
  TEAM_PARTICIPATION_OPTIONS,
  type Hackathon,
  type HackathonWriteInput,
  type TeamParticipation,
} from "@/features/hackathons/types";
import { zodResolver } from "@/lib/zod-resolver";
import { sanitizeExternalUrl } from "@/lib/utils";

const optionalOfficialUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || sanitizeExternalUrl(value) !== null,
    "Enter a valid public http:// or https:// URL (for example, https://example.org/event).",
  )
  .optional();

const hackathonFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Hackathon title is required.")
      .min(3, "Enter a descriptive title.")
      .max(160, "Keep the title under 160 characters."),
    description: z
      .string()
      .trim()
      .min(1, "Description is required.")
      .max(10000, "Keep the description under 10,000 characters."),
    category: z.string().min(1, "Select a competition category."),
    organizer: z
      .string()
      .trim()
      .min(1, "Organizer name is required.")
      .max(160, "Keep the organizer name under 160 characters."),
    mode: z.enum(COMPETITION_MODES),
    locationName: z.string().optional(),
    registrationStart: z.string().min(1, "Registration opening date is required."),
    registrationDeadline: z.string().min(1, "Registration deadline is required."),
    eventStartDate: z.string().min(1, "Event start date is required."),
    eventEndDate: z.string().min(1, "Event end date is required."),
    teamParticipation: z.enum(TEAM_PARTICIPATION_OPTIONS),
    minTeamSize: z.coerce.number().int().min(1, "Minimum team size must be at least 1."),
    maxTeamSize: z.coerce.number().int().min(1, "Maximum team size must be at least 1."),
    eventUrl: optionalOfficialUrlSchema,
  })
  .superRefine((data, ctx) => {
    if (data.registrationStart && data.registrationDeadline) {
      if (data.registrationDeadline < data.registrationStart) {
        ctx.addIssue({
          code: "custom",
          path: ["registrationDeadline"],
          message: "Deadline must be on or after the opening date.",
        });
      }
    }

    if (data.eventStartDate && data.eventEndDate) {
      if (data.eventEndDate < data.eventStartDate) {
        ctx.addIssue({
          code: "custom",
          path: ["eventEndDate"],
          message: "Event end date must be on or after the start date.",
        });
      }
    }

    if (data.registrationDeadline && data.eventEndDate) {
      if (data.registrationDeadline > data.eventEndDate) {
        ctx.addIssue({
          code: "custom",
          path: ["registrationDeadline"],
          message: "Registration deadline cannot be after the event end date.",
        });
      }
    }

    if (data.teamParticipation === "Team" && data.maxTeamSize < data.minTeamSize) {
      ctx.addIssue({
        code: "custom",
        path: ["maxTeamSize"],
        message: "Max team size must be greater than or equal to min size.",
      });
    }
  });

type HackathonFormValues = z.infer<typeof hackathonFormSchema>;

export interface HackathonFormProps {
  department: Department;
  initialHackathon?: Hackathon | null;
  isSubmitting?: boolean;
  onSave: (input: HackathonWriteInput) => Promise<void>;
  onCancel?: () => void;
}

function formatInitialLocation(hackathon?: Hackathon | null): string {
  if (!hackathon) return "";
  return [hackathon.locationName, hackathon.city, hackathon.state]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

/**
 * Streamlined Department Hackathon Creation & Editing Form.
 * Collects required competition details plus optional Official Link, and locks ownership to `department`.
 */
export function HackathonForm({
  department,
  initialHackathon = null,
  isSubmitting = false,
  onSave,
  onCancel,
}: HackathonFormProps) {
  const [openToAllDepartmentStudents, setOpenToAllDepartmentStudents] = React.useState(
    initialHackathon ? initialHackathon.openToAllDepartmentStudents : true,
  );
  const [eligibleYears, setEligibleYears] = React.useState<AcademicYear[]>(
    initialHackathon?.eligibleYears ?? [],
  );
  const [eligibleSemesters, setEligibleSemesters] = React.useState<string[]>(
    initialHackathon?.eligibleSemesters ?? [],
  );
  const [eligibilityError, setEligibilityError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [previewHackathon, setPreviewHackathon] = React.useState<Hackathon | null>(null);
  const [todayIso] = React.useState(() => new Date().toISOString().slice(0, 10));

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<HackathonFormValues>({
    defaultValues: {
      title: initialHackathon?.title ?? "",
      description: initialHackathon?.description ?? "",
      category: initialHackathon?.category ?? "Hackathon",
      organizer: initialHackathon?.organizer ?? `${department.name} Association`,
      mode: initialHackathon?.mode ?? "Offline",
      locationName: formatInitialLocation(initialHackathon),
      registrationStart: initialHackathon?.registrationStart ?? todayIso,
      registrationDeadline: initialHackathon?.registrationDeadline ?? "",
      eventStartDate: initialHackathon?.eventStartDate ?? "",
      eventEndDate: initialHackathon?.eventEndDate ?? "",
      teamParticipation: initialHackathon?.teamParticipation ?? "Team",
      minTeamSize: initialHackathon?.minTeamSize ?? 2,
      maxTeamSize: initialHackathon?.maxTeamSize ?? 4,
      eventUrl: initialHackathon?.eventUrl ?? initialHackathon?.registrationUrl ?? "",
    },
    resolver: zodResolver(hackathonFormSchema) as never,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const selectedMode = watch("mode");
  const selectedTeamParticipation = watch("teamParticipation");
  const selectedCategory = watch("category");

  const allowedSemestersForYears = React.useMemo(() => {
    const allowed: string[] = [];
    for (const year of ACADEMIC_YEARS) {
      if (eligibleYears.includes(year)) {
        allowed.push(...YEAR_SEMESTERS[year]);
      }
    }
    return allowed;
  }, [eligibleYears]);

  const allYearsSelected = eligibleYears.length === ACADEMIC_YEARS.length;
  const allAllowedSemestersSelected =
    allowedSemestersForYears.length > 0 &&
    allowedSemestersForYears.every((sem) => eligibleSemesters.includes(sem));

  const toggleAllYears = () => {
    setEligibilityError(null);
    if (allYearsSelected) {
      setEligibleYears([]);
      setEligibleSemesters([]);
    } else {
      setEligibleYears([...ACADEMIC_YEARS]);
    }
  };

  const toggleYear = (year: AcademicYear) => {
    setEligibilityError(null);
    const exists = eligibleYears.includes(year);
    const nextYears = exists
      ? eligibleYears.filter((y) => y !== year)
      : [...eligibleYears, year];

    setEligibleYears(nextYears);

    // Keep only semesters valid for the newly selected years
    const validSemesters = new Set<string>();
    for (const y of nextYears) {
      for (const sem of YEAR_SEMESTERS[y]) {
        validSemesters.add(sem);
      }
    }
    setEligibleSemesters((prev) => prev.filter((sem) => validSemesters.has(sem)));
  };

  const toggleAllSemesters = () => {
    setEligibilityError(null);
    if (allAllowedSemestersSelected) {
      setEligibleSemesters([]);
    } else {
      setEligibleSemesters([...allowedSemestersForYears]);
    }
  };

  const toggleSemester = (semester: string) => {
    setEligibilityError(null);
    setEligibleSemesters((prev) =>
      prev.includes(semester)
        ? prev.filter((item) => item !== semester)
        : [...prev, semester],
    );
  };

  const handleTeamParticipationChange = (
    event: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    const next = event.target.value as TeamParticipation;
    if (next === "Solo") {
      setValue("minTeamSize", 1, { shouldValidate: true });
      setValue("maxTeamSize", 1, { shouldValidate: true });
    } else if (getValues("maxTeamSize") <= 1) {
      setValue("minTeamSize", 2, { shouldValidate: true });
      setValue("maxTeamSize", 4, { shouldValidate: true });
    }
  };

  const validateEligibility = (): boolean => {
    if (openToAllDepartmentStudents) {
      setEligibilityError(null);
      return true;
    }
    if (eligibleYears.length === 0) {
      setEligibilityError("Select at least one academic year or enable open department access.");
      return false;
    }
    if (eligibleSemesters.length === 0) {
      setEligibilityError("Select at least one semester for the chosen academic years.");
      return false;
    }
    setEligibilityError(null);
    return true;
  };

  const buildPayload = (
    values: HackathonFormValues,
    targetStatus: "Draft" | "Published",
  ): HackathonWriteInput => ({
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category,
    organizer: values.organizer.trim(),
    competitionType: values.category,
    mode: values.mode,
    locationName: values.mode === "Online" ? undefined : values.locationName?.trim() || undefined,
    registrationStart: values.registrationStart,
    registrationDeadline: values.registrationDeadline,
    eventStartDate: values.eventStartDate,
    eventEndDate: values.eventEndDate,
    teamParticipation: values.teamParticipation,
    minTeamSize: values.teamParticipation === "Solo" ? 1 : Number(values.minTeamSize),
    maxTeamSize: values.teamParticipation === "Solo" ? 1 : Number(values.maxTeamSize),
    eventUrl: sanitizeExternalUrl(values.eventUrl),
    registrationUrl: null,
    openToAllDepartmentStudents,
    eligibleYears: openToAllDepartmentStudents ? [] : [...eligibleYears],
    eligibleSemesters: openToAllDepartmentStudents ? [] : [...eligibleSemesters],
    status: targetStatus,
  });

  const submitWithStatus = (targetStatus: "Draft" | "Published") =>
    handleSubmit(
      async (values) => {
        setSubmitError(null);
        if (!validateEligibility()) return;
        try {
          await onSave(buildPayload(values, targetStatus));
        } catch (err) {
          setSubmitError(
            err instanceof Error ? err.message : "Failed to save hackathon.",
          );
        }
      },
      () => {
        validateEligibility();
        setSubmitError("Please resolve the highlighted validation errors before continuing.");
      },
    );

  const handlePreview = () => {
    const v = getValues();
    const min = v.teamParticipation === "Solo" ? 1 : Number(v.minTeamSize) || 1;
    const max = v.teamParticipation === "Solo" ? 1 : Number(v.maxTeamSize) || min;
    const lockedDept = getDepartmentById(department.id) ?? department;
    setPreviewHackathon({
      id: initialHackathon?.id ?? "preview",
      title: v.title.trim() || "Untitled Competition",
      shortDescription: "",
      description:
        v.description.trim() || "Competition overview preview.",
      category: v.category || "Hackathon",
      organizer: v.organizer.trim() || `${lockedDept.name} Association`,
      competitionType: v.category || "Hackathon",
      mode: v.mode,
      location: {
        locationName: v.mode === "Online" ? undefined : v.locationName?.trim() || undefined,
      },
      locationName: v.mode === "Online" ? undefined : v.locationName?.trim() || undefined,
      isRemote: v.mode === "Online",
      registrationStart: v.registrationStart || "TBD",
      registrationDeadline: v.registrationDeadline || "TBD",
      eventStartDate: v.eventStartDate || "TBD",
      eventEndDate: v.eventEndDate || "TBD",
      teamParticipation: v.teamParticipation,
      minTeamSize: min,
      maxTeamSize: max,
      teamSizeLabel:
        v.teamParticipation === "Solo"
          ? "Solo (1 member)"
          : min === max
          ? `${min} members`
          : `${min}–${max} members`,
      eventUrl: sanitizeExternalUrl(v.eventUrl),
      registrationUrl: null,
      departmentId: lockedDept.id,
      openToAllDepartmentStudents,
      eligibleYears: openToAllDepartmentStudents ? [] : [...eligibleYears],
      eligibleSemesters: openToAllDepartmentStudents ? [] : [...eligibleSemesters],
      status: initialHackathon?.status ?? "Draft",
      createdBy: "preview",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {/* 1. Basic Details */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">1. Basic Details</h2>
          <p className="text-xs text-secondary-text">
            Required title, description, and organizer shown to eligible students.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Hackathon title"
            required
            placeholder="e.g. BioMed Device Innovation Sprint"
            {...register("title")}
            error={errors.title?.message}
          />
          <Input
            label="Organizer"
            required
            placeholder="Department club, lab, or partner organization"
            {...register("organizer")}
            error={errors.organizer?.message}
          />
        </div>

        <Textarea
          id="detailed-description"
          label="Description"
          required
          rows={4}
          placeholder="Describe problem statements, rules, and deliverables..."
          {...register("description")}
          error={errors.description?.message}
        />
      </Card>

      {/* 2. Category, Mode & Schedule */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            2. Category, Mode &amp; Schedule
          </h2>
          <p className="text-xs text-secondary-text">
            Registration closes automatically after the registration deadline.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Locked Department Ownership */}
          <div className="space-y-1.5">
            <label
              htmlFor="locked-department"
              className="block text-xs font-medium text-primary leading-none"
            >
              Owning Department
            </label>
            <div className="relative">
              <input
                id="locked-department"
                type="text"
                readOnly
                disabled
                value={`${department.name} (${department.code})`}
                className="flex h-10 w-full rounded-md border border-border bg-muted px-3 pr-9 py-2 text-base sm:text-sm font-medium text-primary cursor-not-allowed"
              />
              <Lock
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
                aria-hidden="true"
              />
            </div>
          </div>

          <Select
            label="Competition category"
            required
            options={COMPETITION_CATEGORIES}
            value={selectedCategory}
            {...register("category")}
            error={errors.category?.message}
          />

          <Select
            label="Competition mode"
            required
            options={COMPETITION_MODES}
            value={selectedMode}
            {...register("mode")}
            error={errors.mode?.message}
          />

          {selectedMode !== "Online" && (
            <Input
              label="Venue / Location (optional)"
              placeholder="e.g. Main Auditorium, Block B"
              {...register("locationName")}
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <Input
            label="Registration opening date"
            type="date"
            required
            {...register("registrationStart")}
            error={errors.registrationStart?.message}
          />
          <Input
            label="Registration deadline"
            type="date"
            required
            {...register("registrationDeadline")}
            error={errors.registrationDeadline?.message}
          />
          <Input
            label="Event start date"
            type="date"
            required
            {...register("eventStartDate")}
            error={errors.eventStartDate?.message}
          />
          <Input
            label="Event end date"
            type="date"
            required
            {...register("eventEndDate")}
            error={errors.eventEndDate?.message}
          />
        </div>
      </Card>

      {/* 3. Team & Eligibility */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            3. Team &amp; Eligibility
          </h2>
          <p className="text-xs text-secondary-text">
            Set solo or team format and which {department.name} students can enter.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="Participation format"
            required
            options={TEAM_PARTICIPATION_OPTIONS}
            value={selectedTeamParticipation}
            {...register("teamParticipation", {
              onChange: handleTeamParticipationChange,
            })}
            error={errors.teamParticipation?.message}
          />

          {selectedTeamParticipation === "Team" && (
            <>
              <Input
                label="Minimum team size"
                type="number"
                min={1}
                {...register("minTeamSize")}
                error={errors.minTeamSize?.message}
              />

              <Input
                label="Maximum team size"
                type="number"
                min={1}
                {...register("maxTeamSize")}
                error={errors.maxTeamSize?.message}
              />
            </>
          )}
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-primary cursor-pointer select-none">
          <input
            id="open-to-all-department-students"
            name="openToAllDepartmentStudents"
            type="checkbox"
            checked={openToAllDepartmentStudents}
            onChange={(event) => {
              setEligibilityError(null);
              setOpenToAllDepartmentStudents(event.target.checked);
            }}
            className="h-4 w-4 rounded border-border accent-accent cursor-pointer"
          />
          <span>Open to all eligible students in my department.</span>
        </label>

        {!openToAllDepartmentStudents && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 rounded-md border border-border bg-background p-4">
            {/* Academic Year multi-select */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-secondary-text">
                  Academic Year
                </span>
                <button
                  type="button"
                  onClick={toggleAllYears}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  {allYearsSelected ? "Clear years" : "All years"}
                </button>
              </div>
              <div className="space-y-1.5">
                {ACADEMIC_YEARS.map((year) => (
                  <label
                    key={year}
                    className="flex items-center gap-2 text-xs text-primary cursor-pointer select-none"
                  >
                    <input
                      id={`eligible-year-${year.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                      name="eligibleYears"
                      type="checkbox"
                      checked={eligibleYears.includes(year)}
                      onChange={() => toggleYear(year)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                    />
                    <span>{year}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Dynamic Semester multi-select */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-secondary-text">
                  Semester
                </span>
                {allowedSemestersForYears.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleAllSemesters}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    {allAllowedSemestersSelected ? "Clear semesters" : "All semesters"}
                  </button>
                )}
              </div>

              {allowedSemestersForYears.length === 0 ? (
                <p className="text-xs text-secondary-text">
                  Select one or more academic years to choose eligible semesters.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {allowedSemestersForYears.map((semester) => (
                    <label
                      key={semester}
                      className="flex items-center gap-2 text-xs text-primary cursor-pointer select-none"
                    >
                      <input
                        id={`eligible-semester-${semester.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                        name="eligibleSemesters"
                        type="checkbox"
                        checked={eligibleSemesters.includes(semester)}
                        onChange={() => toggleSemester(semester)}
                        className="h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                      />
                      <span>{semester}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {eligibilityError && (
          <p className="text-xs text-danger" role="alert">
            {eligibilityError}
          </p>
        )}
      </Card>

      {/* 4. Official Link (Optional) */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            4. Official Link (Optional)
          </h2>
          <p className="text-xs text-secondary-text">
            Optional link to the official competition website or portal.
          </p>
        </div>

        <Input
          label="Official Link (optional)"
          type="url"
          placeholder="https://official-website.org/event"
          {...register("eventUrl")}
          error={errors.eventUrl?.message}
        />
      </Card>

      {/* 5. Publishing Actions */}
      <Card padding="md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-primary">5. Publishing</h2>
              <Badge variant="default">{department.name}</Badge>
            </div>
            <p className="text-xs text-secondary-text">
              Drafts remain private to {department.name} admins until published.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onCancel && (
              <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handlePreview}
              disabled={isSubmitting}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Preview
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={isSubmitting}
              onClick={submitWithStatus("Draft")}
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              Save Draft
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              onClick={submitWithStatus("Published")}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Publish
            </Button>
          </div>
        </div>
      </Card>

      {/* Preview Modal */}
      <ModalShell
        open={Boolean(previewHackathon)}
        onClose={() => setPreviewHackathon(null)}
        ariaLabel="Competition Preview"
        maxWidthClassName="max-w-xl"
      >
        {previewHackathon && (
          <div className="p-5 sm:p-6 space-y-4 bg-background/40">
            <div className="pr-8 border-b border-border pb-3">
              <h3 className="text-sm font-semibold text-primary">
                Student Feed Preview
              </h3>
              <p className="text-xs text-secondary-text">
                Visible only to eligible {department.name} students once published.
              </p>
            </div>
            <HackathonCard hackathon={previewHackathon} />
          </div>
        )}
      </ModalShell>
    </div>
  );
}
