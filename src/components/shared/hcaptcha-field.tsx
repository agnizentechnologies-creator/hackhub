import * as React from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { getHCaptchaSiteKey } from "@/lib/hcaptcha";

export interface HCaptchaFieldHandle {
  reset: () => void;
}

export interface HCaptchaFieldProps {
  onTokenChange: (token: string | null) => void;
  error?: string | null;
}

/**
 * Reusable hCaptcha challenge widget for authentication forms.
 * Memoized and ref-stabilized so keystrokes in parent forms never trigger
 * widget re-mounts or visual flicker.
 */
export const HCaptchaField = React.memo(
  React.forwardRef<HCaptchaFieldHandle, HCaptchaFieldProps>(
    function HCaptchaField({ onTokenChange, error }, ref) {
      const captchaRef = React.useRef<HCaptcha | null>(null);
      const onTokenChangeRef = React.useRef(onTokenChange);
      React.useEffect(() => {
        onTokenChangeRef.current = onTokenChange;
      }, [onTokenChange]);

      const [widgetError, setWidgetError] = React.useState<string | null>(null);
      const siteKey = getHCaptchaSiteKey();

      React.useImperativeHandle(
        ref,
        () => ({
          reset() {
            setWidgetError(null);
            onTokenChangeRef.current(null);
            captchaRef.current?.resetCaptcha();
          },
        }),
        [],
      );

      const handleVerify = React.useCallback((token: string) => {
        setWidgetError(null);
        onTokenChangeRef.current(token);
      }, []);

      const handleExpire = React.useCallback(() => {
        onTokenChangeRef.current(null);
      }, []);

      const handleError = React.useCallback(() => {
        onTokenChangeRef.current(null);
        setWidgetError("Security verification failed to load. Please refresh and try again.");
      }, []);

      const displayedError = error || widgetError;

      return (
        <div className="space-y-1.5">
          <div className="flex justify-center sm:justify-start overflow-x-auto">
            <HCaptcha
              ref={captchaRef}
              sitekey={siteKey}
              onVerify={handleVerify}
              onExpire={handleExpire}
              onError={handleError}
            />
          </div>
          {displayedError && (
            <p role="alert" className="text-xs text-danger">
              {displayedError}
            </p>
          )}
        </div>
      );
    },
  ),
);
