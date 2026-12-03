import * as React from "react";
import { Card } from "@/components/ui/card";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const ADSENSE_CLIENT = "ca-pub-8212518191771961";

export interface AdBannerSlotProps {
  slotId?: string;
  label?: string;
  minHeightClassName?: string;
  className?: string;
}

/**
 * Vintage archival container for manual Google AdSense display units.
 * Renders only when a numeric `slotId` is configured (Auto Ads run independently
 * via `index.html`), preserving fixed vertical height so layout never shifts.
 */
export function AdBannerSlot({
  slotId,
  label = "Sponsored Notice",
  minHeightClassName = "min-h-[100px]",
  className,
}: AdBannerSlotProps) {
  const pushedRef = React.useRef(false);
  const trimmedSlot = slotId?.trim();

  React.useEffect(() => {
    if (!trimmedSlot || pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore ad-blocker or StrictMode duplicate initialization failures.
    }
  }, [trimmedSlot]);

  if (!trimmedSlot) return null;

  return (
    <aside aria-label={label} className={className}>
      <Card
        padding="sm"
        className="overflow-hidden border-dashed border-border bg-muted/35"
      >
        <div className="mb-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-secondary-text">
          <span>{label}</span>
          <span>AdSense</span>
        </div>
        <div className={minHeightClassName}>
          <ins
            className="adsbygoogle block w-full"
            data-ad-client={ADSENSE_CLIENT}
            data-ad-slot={trimmedSlot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      </Card>
    </aside>
  );
}
