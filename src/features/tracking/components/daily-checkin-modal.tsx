import * as React from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileText,
  Trash2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModalShell } from "@/components/ui/modal-shell";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatShortDate } from "@/lib/utils";
import {
  PPT_STATUS_OPTIONS,
  PROJECT_STAGE_OPTIONS,
  type DailyCheckinRecord,
  type PptStatus,
  type ProjectStage,
} from "../types";
import { getWeekStartIso, type FollowUpDateBounds } from "../utils";

export interface DailyCheckinModalProps {
  open: boolean;
  onClose: () => void;
  hackathonId: string;
  hackathonTitle: string;
  teamName: string | null;
  bounds: FollowUpDateBounds;
  existingCheckins: readonly DailyCheckinRecord[];
  initialDate?: string;
  isSubmitting: boolean;
  isDeleting?: boolean;
  onSubmit: (input: {
    hackathonId: string;
    checkinDate: string;
    pptStatus: PptStatus;
    projectStage: ProjectStage | null;
    writtenStatement: string | null;
  }) => Promise<unknown>;
  onDelete?: (checkinId: string) => Promise<unknown>;
}

export function DailyCheckinModal({
  open,
  onClose,
  hackathonId,
  hackathonTitle,
  teamName,
  bounds,
  existingCheckins,
  initialDate,
  isSubmitting,
  isDeleting = false,
  onSubmit,
  onDelete,
}: DailyCheckinModalProps) {
  const initialWeek = initialDate
    ? getWeekStartIso(initialDate)
    : bounds.maxWeekStart;
  const defaultWeek = bounds.loggableWeeks.some(
    (w) => w.weekStart === initialWeek,
  )
    ? initialWeek
    : bounds.maxWeekStart;

  const [checkinWeek, setCheckinWeek] = React.useState(defaultWeek);
  const [pptStatus, setPptStatus] = React.useState<PptStatus>("in_progress");
  const [projectStage, setProjectStage] = React.useState<ProjectStage | "">(
    "development",
  );
  const [writtenStatement, setWrittenStatement] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  const checkinsByWeek = React.useMemo(() => {
    const map = new Map<string, DailyCheckinRecord>();
    for (const item of existingCheckins) {
      map.set(getWeekStartIso(item.checkinDate), item);
    }
    return map;
  }, [existingCheckins]);

  const hydrateForWeek = React.useCallback(
    (weekStartKey: string) => {
      const existing = checkinsByWeek.get(weekStartKey);
      if (existing) {
        setPptStatus(existing.pptStatus);
        setProjectStage(existing.projectStage ?? "");
        setWrittenStatement(existing.writtenStatement ?? "");
      } else {
        const latest = existingCheckins[0];
        setPptStatus(latest?.pptStatus ?? "not_submitted");
        setProjectStage(latest?.projectStage ?? "ideation");
        setWrittenStatement("");
      }
      setFormError(null);
    },
    [checkinsByWeek, existingCheckins],
  );

  const [prevSessionKey, setPrevSessionKey] = React.useState("");
  const sessionKey = open ? `${hackathonId}:${defaultWeek}` : "";
  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    if (open) {
      setCheckinWeek(defaultWeek);
      const existing = existingCheckins.find(
        (c) => getWeekStartIso(c.checkinDate) === defaultWeek,
      );
      if (existing) {
        setPptStatus(existing.pptStatus);
        setProjectStage(existing.projectStage ?? "");
        setWrittenStatement(existing.writtenStatement ?? "");
      } else {
        const latest = existingCheckins[0];
        setPptStatus(latest?.pptStatus ?? "not_submitted");
        setProjectStage(latest?.projectStage ?? "ideation");
        setWrittenStatement("");
      }
      setFormError(null);
    }
  }

  const existingForSelectedWeek = checkinsByWeek.get(checkinWeek);
  const weekOptions = React.useMemo(
    () =>
      [...bounds.loggableWeeks]
        .reverse()
        .map((week) => ({
          value: week.weekStart,
          label: `${week.label}${checkinsByWeek.has(week.weekStart) ? " (Logged)" : " (Pending)"}`,
        })),
    [bounds.loggableWeeks, checkinsByWeek],
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedStatement = writtenStatement.trim();
    if (!projectStage && !trimmedStatement) {
      setFormError(
        "Select a project stage option (MCQ) or write a progress statement.",
      );
      return;
    }

    try {
      await onSubmit({
        hackathonId,
        checkinDate: checkinWeek,
        pptStatus,
        projectStage: projectStage || null,
        writtenStatement: trimmedStatement || null,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save weekly check-in.",
      );
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Weekly PPT and Project Progress Check-In"
      maxWidthClassName="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
        <div className="pr-8 border-b border-border pb-3.5 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Weekly Progress Check-In
            </span>
            {teamName ? (
              <Badge variant="violet" className="gap-1">
                <Users className="w-3 h-3" aria-hidden="true" />
                Shared Team: {teamName}
              </Badge>
            ) : (
              <Badge variant="primary">Solo Participant</Badge>
            )}
          </div>
          <h2 className="font-serif text-xl font-medium text-primary leading-snug">
            {hackathonTitle}
          </h2>
          <p className="text-xs text-secondary-text">
            {teamName
              ? "Submit once per week — any accepted team member's update covers the entire team."
              : "Confirm your PPT submission and share a quick weekly project status."}
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
          <Select
            label="Check-In Week"
            value={checkinWeek}
            disabled={weekOptions.length === 0 || isSubmitting}
            options={
              weekOptions.length > 0
                ? weekOptions
                : [{ value: checkinWeek, label: `Week of ${formatShortDate(checkinWeek)}` }]
            }
            onChange={(e) => {
              const nextWeek = e.target.value;
              setCheckinWeek(nextWeek);
              hydrateForWeek(nextWeek);
            }}
          />
          <div className="rounded-lg border border-border bg-background/60 px-3 py-2 text-xs text-secondary-text flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
            <span>
              Event window: {formatShortDate(bounds.startDate)} –{" "}
              {formatShortDate(bounds.endDate)}
            </span>
          </div>
        </div>

        {existingForSelectedWeek && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              Logged for week of {formatShortDate(checkinWeek)}
            </span>
            <span className="text-[11px] text-emerald-800">
              Updated by {existingForSelectedWeek.updatedByName || existingForSelectedWeek.submittedByName}
            </span>
          </div>
        )}

        {/* 1. PPT Submission Confirmation MCQ */}
        <fieldset className="space-y-2">
          <legend className="block text-xs font-semibold text-primary">
            1. Have you submitted the PPT? <span className="text-danger">*</span>
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {PPT_STATUS_OPTIONS.map((option) => {
              const selected = pptStatus === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    "flex flex-col gap-1 rounded-lg border px-3 py-2.5 text-xs cursor-pointer transition-colors",
                    selected
                      ? "border-accent bg-accent-tint/70 text-primary ring-1 ring-accent/40"
                      : "border-border bg-surface text-secondary-text hover:border-primary/35",
                  )}
                >
                  <span className="flex items-center gap-2 font-semibold text-primary">
                    <input
                      type="radio"
                      name="pptStatus"
                      value={option.value}
                      checked={selected}
                      onChange={() => setPptStatus(option.value)}
                      className="h-3.5 w-3.5 accent-accent"
                    />
                    <span>{option.label}</span>
                  </span>
                  <span className="text-[11px] leading-snug text-secondary-text pl-5">
                    {option.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* 2. Weekly Project Status (MCQ +/or Written Statement) */}
        <fieldset className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="block text-xs font-semibold text-primary">
              2. This Week&apos;s Project Status (MCQ or Written Statement)
            </legend>
            <button
              type="button"
              onClick={() => setProjectStage("")}
              className={cn(
                "text-[11px] font-medium underline cursor-pointer",
                projectStage === ""
                  ? "text-accent"
                  : "text-secondary-text hover:text-primary",
              )}
            >
              {projectStage === ""
                ? "Using written statement only"
                : "Skip MCQ & write statement only"}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PROJECT_STAGE_OPTIONS.map((stage) => {
              const selected = projectStage === stage.value;
              return (
                <label
                  key={stage.value}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors",
                    selected
                      ? "border-accent bg-accent-tint/70 text-primary font-semibold"
                      : "border-border bg-surface text-secondary-text hover:border-primary/35",
                  )}
                >
                  <input
                    type="radio"
                    name="projectStage"
                    value={stage.value}
                    checked={selected}
                    onChange={() => setProjectStage(stage.value)}
                    className="h-3.5 w-3.5 accent-accent shrink-0"
                  />
                  <span>{stage.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <Textarea
          label={
            projectStage === ""
              ? "Written Project Progress Statement (Required when MCQ is skipped)"
              : "Written Progress Statement (Optional details / blockers)"
          }
          rows={3}
          maxLength={2000}
          value={writtenStatement}
          onChange={(e) => setWrittenStatement(e.target.value)}
          placeholder="Summarize this week's progress, PPT submission link/notes, or next milestone..."
          helperText={`${writtenStatement.length}/2000 characters. Choose a stage, write a statement, or both.`}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          {existingForSelectedWeek && onDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-danger hover:text-danger"
              isLoading={isDeleting}
              disabled={isSubmitting || isDeleting}
              onClick={async () => {
                try {
                  await onDelete(existingForSelectedWeek.id);
                  onClose();
                } catch (err) {
                  setFormError(
                    err instanceof Error ? err.message : "Unable to delete check-in.",
                  );
                }
              }}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Remove Entry
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting || isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              disabled={weekOptions.length === 0 || isDeleting}
            >
              Save Weekly Status
            </Button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
