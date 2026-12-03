/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_HCAPTCHA_SITE_KEY?: string;
  readonly VITE_ADSENSE_LANDING_SLOT?: string;
  readonly VITE_ADSENSE_DIRECTORY_SLOT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
