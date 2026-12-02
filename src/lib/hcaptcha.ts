const DEFAULT_HCAPTCHA_SITE_KEY = "8788c1ea-98bc-4994-82a4-28384b60bfd8";

/**
 * Returns the configured public hCaptcha site key for client-side verification.
 */
export function getHCaptchaSiteKey(): string {
  return import.meta.env.VITE_HCAPTCHA_SITE_KEY?.trim() || DEFAULT_HCAPTCHA_SITE_KEY;
}
