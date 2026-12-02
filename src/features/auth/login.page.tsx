import * as React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Eye, EyeOff } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  HCaptchaField,
  type HCaptchaFieldHandle,
} from "@/components/shared/hcaptcha-field";
import { zodResolver } from "@/lib/zod-resolver";
import {
  sanitizeInternalRedirect,
  type RedirectLocationState,
} from "./route-guards";
import { signInStudent } from "./student-auth.service";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "College email is required.")
    .email("Enter a valid college email address."),
  password: z
    .string()
    .min(1, "Password is required."),
});

type LoginForm = z.infer<typeof loginSchema>;

/**
 * Student Sign In page backed by Supabase Auth.
 */
export function Login() {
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
  } = useForm<LoginForm>({
    defaultValues: { email: "", password: "" },
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const onValidSubmit = async (data: LoginForm) => {
    setFormError(null);
    setCaptchaError(null);
    if (!captchaToken) {
      setCaptchaError("Please complete the hCaptcha verification.");
      return;
    }
    try {
      await signInStudent(data.email, data.password, captchaToken);
      const state = location.state as RedirectLocationState | null;
      navigate(sanitizeInternalRedirect(state?.from), { replace: true });
    } catch (err) {
      captchaRef.current?.reset();
      setFormError(err instanceof Error ? err.message : "Unable to sign in.");
    }
  };

  const onInvalidSubmit = () => {
    setFormError("Please enter your college email and password.");
  };

  return (
    <section className="flex min-h-[calc(100svh-7rem)] items-center justify-center py-6 sm:py-10">
      <div className="w-full max-w-[440px]">
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="px-6 pt-7 pb-5 sm:px-8 sm:pt-8 border-b border-border bg-surface">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" aria-hidden="true" />
              Student Portal
            </div>
            <CardTitle className="text-xl sm:text-2xl">
              Sign in to HackHub Campus
            </CardTitle>
            <CardDescription className="text-sm">
              Sign in with your college email to access your dashboard and eligible competitions.
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-0 px-6 py-6 sm:px-8">
            <form
              onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)}
              className="space-y-4"
              noValidate
            >
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <Input
                label="College email"
                type="email"
                autoComplete="email"
                placeholder="student@university.edu"
                required
                {...register("email")}
                error={errors.email?.message}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-primary leading-none"
                  >
                    Password
                    <span className="ml-0.5 text-danger" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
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
                    Sign In
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="mt-0 border-t border-border bg-background/60 px-6 py-4 sm:px-8 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-secondary-text">
              New to campus?{" "}
              <Link to="/signup" className="font-medium text-accent hover:underline">
                Create Account
              </Link>
            </p>
            <Link
              to="/hackathons"
              className="text-xs font-medium text-secondary-text hover:text-primary transition-colors"
            >
              Browse hackathons
            </Link>
          </CardFooter>
        </Card>
      </div>
    </section>
  );
}
