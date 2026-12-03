import { config as configureZod } from "zod";

/**
 * Disables Zod v4's `new Function()` JIT probe so strict Content-Security-Policy
 * headers without `'unsafe-eval'` never record a CSP violation on page load.
 */
configureZod({ jitless: true });
