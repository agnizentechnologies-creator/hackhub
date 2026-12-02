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
 * Captcha tokens are single-use; callers should invoke `ref.current?.reset()`
 * after any failed submission.
 */
export const HCaptchaField = React.forwardRef<HCaptchaFieldHandle, HCaptchaFieldProps>(
  function HCaptchaField({ onTokenChange, error }, ref) {
    const captchaRef = React.useRef<HCaptcha | null>(null);
    const [widgetError, setWidgetError] = React.useState<string | null>(null);
    const siteKey = getHCaptchaSiteKey();

    React.useImperativeHandle(
      ref,
      () => ({
        reset() {
          setWidgetError(null);
          onTokenChange(null);
          captchaRef.current?.resetCaptcha();
        },
      }),
      [onTokenChange],
    );

    const displayedError = error || widgetError;

    return (
      <div className="space-y-1.5">
        <div className="flex justify-center sm:justify-start overflow-x-auto">
          <HCaptcha
            ref={captchaRef}
            sitekey={siteKey}
            onVerify={(token) => {
              setWidgetError(null);
              onTokenChange(token);
            }}
            onExpire={() => {
              onTokenChange(null);
            }}
            onError={() => {
              onTokenChange(null);
              setWidgetError("Security verification failed to load. Please refresh and try again.");
            }}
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
);
