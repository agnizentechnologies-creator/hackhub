import * as React from "react";
import { AlertCircle, Calendar, CheckCircle2, FileText, Users } from "lucide-react";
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
import type { FollowUpDateBounds } from "../utils";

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
  onSubmit: (input: {
    hackathonId: string;
    checkinDate: string;
    pptStatus: PptStatus;
    projectStage: ProjectStage | null;
    writtenStatement: string | null;
  }) => Promise<unknown>;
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
  onSubmit,
}: DailyCheckinModalProps) {
  const defaultDate =
    initialDate && bounds.loggableDates.includes(initialDate)
      ? initialDate
      : bounds.maxLoggableDate;

  const [checkinDate, setCheckinDate] = React.useState(defaultDate);
  const [pptStatus, setPptStatus] = React.useState<PptStatus>("in_progress");
  const [projectStage, setProjectStage] = React.useState<ProjectStage | "">(
    "development",
  );
  const [writtenStatement, setWrittenStatement] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  const checkinsByDate = React.useMemo(() => {
    const map = new Map<string, DailyCheckinRecord>();
    for (const item of existingCheckins) {
      map.set(item.checkinDate, item);
    }
    return map;
  }, [existingCheckins]);

  const hydrateForDate = React.useCallback(
    (dateKey: string) => {
      const existing = checkinsByDate.get(dateKey);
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
    [checkinsByDate, existingCheckins],
  );

  const [prevSessionKey, setPrevSessionKey] = React.useState("");
  const sessionKey = open ? `${hackathonId}:${defaultDate}` : "";
  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    if (open) {
      setCheckinDate(defaultDate);
      const existing = existingCheckins.find((c) => c.checkinDate === defaultDate);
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

  const existingForSelectedDate = checkinsByDate.get(checkinDate);
  const dateOptions = React.useMemo(
    () =>
      [...bounds.loggableDates]
        .reverse()
        .map((dateStr) => ({
          value: dateStr,
          label: `${formatShortDate(dateStr)}${checkinsByDate.has(dateStr) ? " (Logged)" : " (Pending)"}`,
        })),
    [bounds.loggableDates, checkinsByDate],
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
        checkinDate,
        pptStatus,
        projectStage: projectStage || null,
        writtenStatement: trimmedStatement || null,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save daily check-in.",
      );
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Daily PPT and Project Progress Check-In"
      maxWidthClassName="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
        <div className="pr-8 border-b border-border pb-3.5 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Daily Follow-Up Check-In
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
              ? "One daily update submitted by any accepted member covers the whole team."
              : "Confirm your PPT submission status and update today's project progress."}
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
            label="Check-In Date"
            value={checkinDate}
            disabled={dateOptions.length === 0 || isSubmitting}
            options={
              dateOptions.length > 0
                ? dateOptions
                : [{ value: checkinDate, label: formatShortDate(checkinDate) }]
            }
            onChange={(e) => {
              const nextDate = e.target.value;
              setCheckinDate(nextDate);
              hydrateForDate(nextDate);
            }}
          />
          <div className="rounded-lg border border-border bg-background/60 px-3 py-2 text-xs text-secondary-text flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
            <span>
              Follow-up window: {formatShortDate(bounds.startDate)} –{" "}
              {formatShortDate(bounds.endDate)}
            </span>
          </div>
        </div>

        {existingForSelectedDate && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              Check-in already recorded for {formatShortDate(checkinDate)}
            </span>
            <span className="text-[11px] text-emerald-800">
              Updated by {existingForSelectedDate.updatedByName || existingForSelectedDate.submittedByName}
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

        {/* 2. Daily Project Status (MCQ +/or Written Statement) */}
        <fieldset className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="block text-xs font-semibold text-primary">
              2. Today&apos;s Project Status (MCQ or Written Statement)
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
          placeholder="Describe what you completed today, PPT submission link/notes, or next milestone..."
          helperText={`${writtenStatement.length}/2000 characters. You may choose an MCQ stage, write a statement, or both.`}
        />

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={isSubmitting}
            disabled={dateOptions.length === 0}
          >
            Save Daily Status
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
