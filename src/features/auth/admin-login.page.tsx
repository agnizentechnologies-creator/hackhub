import * as React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  HCaptchaField,
  type HCaptchaFieldHandle,
} from "@/components/shared/hcaptcha-field";
import { zodResolver } from "@/lib/zod-resolver";
import {
  sanitizeInternalRedirect,
  type RedirectLocationState,
} from "./route-guards";
import { signInAdmin } from "./admin-auth.service";

const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Admin email is required.")
    .email("Enter a valid institutional email address."),
  password: z
    .string()
    .min(1, "Password is required."),
});

type AdminLoginForm = z.infer<typeof adminLoginSchema>;

/**
 * Dedicated Department Admin sign-in page backed by Supabase Auth + `public.admin_profiles`.
 * Verifies database-backed admin authorization before granting access to `/admin`.
 */
export function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null);
  const [captchaError, setCaptchaError] = React.useState<string | null>(null);
  const captchaRef = React.useRef<HCaptchaFieldHandle | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminLoginForm>({
    defaultValues: { email: "", password: "" },
    resolver: zodResolver(adminLoginSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const onValidSubmit = async (data: AdminLoginForm) => {
    setFormError(null);
    setCaptchaError(null);
    if (!captchaToken) {
      setCaptchaError("Please complete the hCaptcha verification.");
      return;
    }
    try {
      await signInAdmin(data.email, data.password, captchaToken);
      const state = location.state as RedirectLocationState | null;
      const candidate = sanitizeInternalRedirect(state?.from, "/admin");
      const target = candidate.startsWith("/admin") ? candidate : "/admin";
      navigate(target, { replace: true });
    } catch (err) {
      captchaRef.current?.reset();
      setFormError(
        err instanceof Error ? err.message : "Unable to sign in as administrator.",
      );
    }
  };

  const onInvalidSubmit = () => {
    setFormError("Please enter your administrator email and password.");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between px-4 py-8">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <a
          href="/"
          className="flex items-center gap-2 text-primary hover:text-primary"
          aria-label="HackHub Campus home"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary font-mono text-xs font-semibold text-white">
            HH
          </span>
          <span className="font-semibold tracking-tight">HackHub</span>
          <span className="text-xs font-medium text-secondary-text">Campus</span>
        </a>
        <span className="inline-flex items-center gap-1.5 rounded border border-[#C6D8EA] bg-accent-tint px-2.5 py-0.5 font-mono text-[11px] font-medium text-accent">
          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
          Admin Console
        </span>
      </div>

      <main className="mx-auto my-8 w-full max-w-md">
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="px-6 pt-6 pb-5 border-b border-border bg-surface">
            <div className="inline-flex w-fit items-center gap-1.5 rounded border border-[#C6D8EA] bg-accent-tint px-2.5 py-0.5 font-mono text-[11px] font-medium text-accent mb-1.5">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              Department Admin Access
            </div>
            <CardTitle className="font-serif text-2xl font-medium">Admin sign in</CardTitle>
            <CardDescription className="text-sm">
              Sign in with your authorized department administrator credentials.
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-0 px-6 py-6">
            <form
              onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)}
              className="space-y-4"
              noValidate
            >
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <Input
                label="Admin email"
                type="email"
                autoComplete="email"
                placeholder="admin@university.edu"
                required
                {...register("email")}
                error={errors.email?.message}
              />

              <Input
                label="Password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter admin password"
                required
                {...register("password")}
                error={errors.password?.message}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-secondary-text hover:text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <div className="rounded-lg border border-border bg-background px-3 py-2.5 flex items-center gap-2 text-xs text-secondary-text">
                <Lock className="w-3.5 h-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span>
                  Admin accounts are provisioned by system administrators. Public signup is disabled.
                </span>
              </div>

              <HCaptchaField
                ref={captchaRef}
                onTokenChange={(token) => {
                  setCaptchaToken(token);
                  if (token) setCaptchaError(null);
                }}
                error={captchaError}
              />

              <Button
                type="submit"
                isLoading={isSubmitting}
                className="w-full"
              >
                {isSubmitting ? (
                  "Signing in…"
                ) : (
                  <>
                    Sign in to Admin Panel
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="mt-0 border-t border-border bg-background/60 px-6 py-3.5 flex flex-row items-center justify-between">
            <a
              href="/login"
              className="text-xs font-medium text-accent hover:underline"
            >
              Student Sign In
            </a>
            <a
              href="/"
              className="text-xs text-secondary-text hover:text-primary transition-colors"
            >
              Return Home
            </a>
          </CardFooter>
        </Card>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-[11px] text-secondary-text">
        HackHub Campus Administrative Portal · Role &amp; Department Verified
      </footer>
    </div>
  );
}
