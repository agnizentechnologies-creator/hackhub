import { FileSpreadsheet, FileText, Files } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ExportFormat } from "@/lib/export-utils";

export interface ExportFormatSelectorProps {
  value: ExportFormat;
  onChange: (format: ExportFormat) => void;
}

const FORMAT_OPTIONS: ReadonlyArray<{
  value: ExportFormat;
  label: string;
  hint: string;
  icon: typeof FileSpreadsheet;
}> = [
  {
    value: "xlsx",
    label: "Excel (.xlsx)",
    hint: "Spreadsheet",
    icon: FileSpreadsheet,
  },
  {
    value: "pdf",
    label: "PDF (.pdf)",
    hint: "Printable report",
    icon: FileText,
  },
  {
    value: "both",
    label: "Both Files",
    hint: ".xlsx + .pdf",
    icon: Files,
  },
];

/**
 * Shared segmented selector allowing students and admins to download
 * structured exports in Excel (.xlsx), PDF (.pdf), or both formats.
 */
export function ExportFormatSelector({
  value,
  onChange,
}: ExportFormatSelectorProps) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="block text-xs font-medium text-primary">
        Download Format
      </legend>
      <div className="grid grid-cols-3 gap-2">
        {FORMAT_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={isSelected}
              className={cn(
                "flex flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left transition-all cursor-pointer",
                isSelected
                  ? "border-accent bg-accent-tint text-primary shadow-[1px_1px_0px_0px_rgba(35,31,32,0.08)]"
                  : "border-border bg-background/60 text-secondary-text hover:border-primary/35 hover:text-primary",
              )}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Icon
                  className={cn(
                    "w-3.5 h-3.5 shrink-0",
                    isSelected ? "text-accent" : "text-secondary-text",
                  )}
                  aria-hidden="true"
                />
                {option.label}
              </span>
              <span className="font-mono text-[10px] text-secondary-text">
                {option.hint}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
