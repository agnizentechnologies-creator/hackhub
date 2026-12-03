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
  COMPETITION_TYPES,
  TEAM_PARTICIPATION_OPTIONS,
  type Hackathon,
  type HackathonWriteInput,
  type TeamParticipation,
} from "@/features/hackathons/types";
import { zodResolver } from "@/lib/zod-resolver";
import { sanitizeExternalUrl } from "@/lib/utils";

const optionalExternalUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || sanitizeExternalUrl(value) !== null,
    "Enter a valid http:// or https:// URL (for example, https://unstop.com/...).",
  )
  .optional();

const hackathonFormSchema = z
  .object({
    title: z.string().trim().min(1, "Hackathon title is required.").min(3, "Enter a descriptive title."),
    shortDescription: z
      .string()
      .trim()
      .min(1, "Short description is required.")
      .max(220, "Keep the short description under 220 characters."),
    description: z.string().trim().min(1, "Detailed description is required."),
    category: z.string().min(1, "Select a competition category."),
    organizer: z.string().trim().min(1, "Organizer name is required."),
    competitionType: z.string().min(1, "Select a competition type."),
    mode: z.enum(COMPETITION_MODES),
    locationName: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    registrationStart: z.string().min(1, "Registration opening date is required."),
    registrationDeadline: z.string().min(1, "Registration deadline is required."),
    eventStartDate: z.string().min(1, "Event start date is required."),
    eventEndDate: z.string().min(1, "Event end date is required."),
    teamParticipation: z.enum(TEAM_PARTICIPATION_OPTIONS),
    minTeamSize: z.coerce.number().int().min(1, "Minimum team size must be at least 1."),
    maxTeamSize: z.coerce.number().int().min(1, "Maximum team size must be at least 1."),
    prizePool: z.string().optional(),
    prizeDetails: z.string().optional(),
    eventUrl: optionalExternalUrlSchema,
    registrationUrl: optionalExternalUrlSchema,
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

/**
 * 7-section Department Hackathon Creation & Editing Form.
 * Department ownership is automatically assigned and locked to `department`.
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
      shortDescription: initialHackathon?.shortDescription ?? "",
      description: initialHackathon?.description ?? "",
      category: initialHackathon?.category ?? "Hackathon",
      organizer: initialHackathon?.organizer ?? `${department.name} Association`,
      competitionType: initialHackathon?.competitionType ?? "Hackathon",
      mode: initialHackathon?.mode ?? "Offline",
      locationName: initialHackathon?.locationName ?? "",
      city: initialHackathon?.city ?? "",
      state: initialHackathon?.state ?? "",
      registrationStart: initialHackathon?.registrationStart ?? "",
      registrationDeadline: initialHackathon?.registrationDeadline ?? "",
      eventStartDate: initialHackathon?.eventStartDate ?? "",
      eventEndDate: initialHackathon?.eventEndDate ?? "",
      teamParticipation: initialHackathon?.teamParticipation ?? "Team",
      minTeamSize: initialHackathon?.minTeamSize ?? 2,
      maxTeamSize: initialHackathon?.maxTeamSize ?? 4,
      prizePool: initialHackathon?.prizePool ?? "",
      prizeDetails: initialHackathon?.prizeDetails ?? "",
      eventUrl: initialHackathon?.eventUrl ?? "",
      registrationUrl: initialHackathon?.registrationUrl ?? "",
    },
    resolver: zodResolver(hackathonFormSchema) as never,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const selectedMode = watch("mode");
  const selectedTeamParticipation = watch("teamParticipation");
  const selectedCategory = watch("category");
  const selectedCompetitionType = watch("competitionType");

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
    shortDescription: values.shortDescription.trim(),
    description: values.description.trim(),
    category: values.category,
    organizer: values.organizer.trim(),
    competitionType: values.competitionType,
    mode: values.mode,
    locationName: values.locationName?.trim() || undefined,
    city: values.city?.trim() || undefined,
    state: values.state?.trim() || undefined,
    registrationStart: values.registrationStart,
    registrationDeadline: values.registrationDeadline,
    eventStartDate: values.eventStartDate,
    eventEndDate: values.eventEndDate,
    teamParticipation: values.teamParticipation,
    minTeamSize: values.teamParticipation === "Solo" ? 1 : Number(values.minTeamSize),
    maxTeamSize: values.teamParticipation === "Solo" ? 1 : Number(values.maxTeamSize),
    prizePool: values.prizePool?.trim() || undefined,
    prizeDetails: values.prizeDetails?.trim() || undefined,
    eventUrl: sanitizeExternalUrl(values.eventUrl),
    registrationUrl: sanitizeExternalUrl(values.registrationUrl),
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
      shortDescription:
        v.shortDescription.trim() || "Short competition summary preview.",
      description:
        v.description.trim() || "Detailed competition overview preview.",
      category: v.category || "Hackathon",
      organizer: v.organizer.trim() || `${lockedDept.name} Association`,
      competitionType: v.competitionType || "Hackathon",
      mode: v.mode,
      location: {
        locationName: v.locationName?.trim() || undefined,
        city: v.city?.trim() || undefined,
        state: v.state?.trim() || undefined,
      },
      locationName: v.locationName?.trim() || undefined,
      city: v.city?.trim() || undefined,
      state: v.state?.trim() || undefined,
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
      prizePool: v.prizePool?.trim() || undefined,
      prizeDetails: v.prizeDetails?.trim() || undefined,
      eventUrl: sanitizeExternalUrl(v.eventUrl),
      registrationUrl: sanitizeExternalUrl(v.registrationUrl),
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
            Core title and descriptions displayed to eligible students.
          </p>
        </div>

        <Input
          label="Hackathon title"
          required
          placeholder="e.g. BioMed Device Innovation Sprint"
          {...register("title")}
          error={errors.title?.message}
        />

        <Input
          label="Short description"
          required
          placeholder="Concise one-line summary for competition cards"
          {...register("shortDescription")}
          error={errors.shortDescription?.message}
        />

        <Textarea
          id="detailed-description"
          label="Detailed description"
          required
          rows={4}
          placeholder="Describe problem statements, judging criteria, and deliverables..."
          {...register("description")}
          error={errors.description?.message}
        />
      </Card>

      {/* 2. Competition Information */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            2. Competition Information
          </h2>
          <p className="text-xs text-secondary-text">
            Department ownership, category, mode, and venue details.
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
            <p className="text-[11px] text-secondary-text">
              Automatically assigned from your admin account and cannot be changed.
            </p>
          </div>

          <Input
            label="Organizer"
            required
            placeholder="Department club, lab, or partner organization"
            {...register("organizer")}
            error={errors.organizer?.message}
          />

          <Select
            label="Competition category"
            required
            options={COMPETITION_CATEGORIES}
            value={selectedCategory}
            {...register("category")}
            error={errors.category?.message}
          />

          <Select
            label="Competition type"
            required
            options={COMPETITION_TYPES}
            value={selectedCompetitionType}
            {...register("competitionType")}
            error={errors.competitionType?.message}
          />

          <Select
            label="Competition mode"
            required
            options={COMPETITION_MODES}
            value={selectedMode}
            {...register("mode")}
            error={errors.mode?.message}
          />

          <Input
            label={selectedMode === "Online" ? "Location name (optional)" : "Location name"}
            placeholder={
              selectedMode === "Online"
                ? "e.g. Virtual / Campus Portal"
                : "e.g. Main Auditorium, Block B"
            }
            {...register("locationName")}
          />

          <Input
            label={selectedMode === "Online" ? "City (optional)" : "City"}
            placeholder="e.g. Bengaluru"
            {...register("city")}
          />

          <Input
            label={selectedMode === "Online" ? "State (optional)" : "State"}
            placeholder="e.g. Karnataka"
            {...register("state")}
          />
        </div>
      </Card>

      {/* 3. Schedule */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">3. Schedule</h2>
          <p className="text-xs text-secondary-text">
            Define registration window and event dates.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

      {/* 4. Team & Participation */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            4. Team &amp; Participation
          </h2>
          <p className="text-xs text-secondary-text">
            Configure solo or team entry rules.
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

          <Input
            label="Minimum team size"
            type="number"
            min={1}
            disabled={selectedTeamParticipation === "Solo"}
            {...register("minTeamSize")}
            error={errors.minTeamSize?.message}
          />

          <Input
            label="Maximum team size"
            type="number"
            min={1}
            disabled={selectedTeamParticipation === "Solo"}
            {...register("maxTeamSize")}
            error={errors.maxTeamSize?.message}
          />
        </div>
      </Card>

      {/* 5. Eligibility */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            5. Department Eligibility
          </h2>
          <p className="text-xs text-secondary-text">
            Control which academic years and semesters in {department.name} can see and enter.
          </p>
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

      {/* 6. Prize Details (Optional) */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            6. Prize Details (Optional)
          </h2>
          <p className="text-xs text-secondary-text">
            Add prize pool or recognition details if applicable.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Prize pool (optional)"
            placeholder="e.g. ₹25,000 or Certificates & Lab Credits"
            {...register("prizePool")}
          />
          <Input
            label="Prize description (optional)"
            placeholder="e.g. Winner, Runner-up, Best Prototype"
            {...register("prizeDetails")}
          />
        </div>
      </Card>

      {/* 7. External Event Links (Optional) */}
      <Card padding="md" className="space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary">
            7. External Event Links
          </h2>
          <p className="text-xs text-secondary-text">
            Optional links to the official event website and external registration page (Unstop, Devpost, Google Forms, or institutional portals).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Event Website URL (optional)"
            type="url"
            placeholder="https://event-website.org or https://devpost.com/..."
            helperText="Official competition overview, schedule, or rules page."
            {...register("eventUrl")}
            error={errors.eventUrl?.message}
          />
          <Input
            label="Registration URL (optional)"
            type="url"
            placeholder="https://unstop.com/... or https://forms.gle/..."
            helperText="External registration form or platform link for students."
            {...register("registrationUrl")}
            error={errors.registrationUrl?.message}
          />
        </div>
      </Card>

      {/* 8. Publishing Actions */}
      <Card padding="md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-primary">8. Publishing</h2>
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
