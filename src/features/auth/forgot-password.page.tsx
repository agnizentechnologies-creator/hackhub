import * as React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from "lucide-react";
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
import { requestPasswordReset } from "./student-auth.service";

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "College email is required.")
    .email("Enter a valid college email address."),
});

type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

/**
 * Student Forgot Password page (`/forgot-password`).
 * Sends a Supabase password reset email redirecting to `/reset-password`.
 */
export function ForgotPassword() {
  const [formError, setFormError] = React.useState<string | null>(null);
  const [sentEmail, setSentEmail] = React.useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null);
  const [captchaError, setCaptchaError] = React.useState<string | null>(null);
  const captchaRef = React.useRef<HCaptchaFieldHandle | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordForm>({
    defaultValues: { email: "" },
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const onValidSubmit = async (data: ForgotPasswordForm) => {
    setFormError(null);
    setCaptchaError(null);
    if (!captchaToken) {
      setCaptchaError("Please complete the hCaptcha verification.");
      return;
    }
    try {
      await requestPasswordReset(data.email, captchaToken);
      setSentEmail(data.email.trim().toLowerCase());
    } catch (err) {
      captchaRef.current?.reset();
      setFormError(
        err instanceof Error ? err.message : "Unable to send password reset email.",
      );
    }
  };

  return (
    <section className="flex min-h-[calc(100svh-7rem)] items-start sm:items-center justify-center py-6 sm:py-10">
      <div className="w-full max-w-[440px]">
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="px-6 pt-7 pb-5 sm:px-8 sm:pt-8 border-b border-border bg-surface">
            <div className="inline-flex w-fit items-center gap-1.5 rounded border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-800 mb-2">
              <Mail className="w-3 h-3" aria-hidden="true" />
              Password Recovery
            </div>
            <CardTitle className="font-serif text-2xl font-medium">
              Reset your password
            </CardTitle>
            <CardDescription className="text-sm">
              Enter your college email address and we&apos;ll send you a reset link.
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-0 px-6 py-6 sm:px-8">
            {sentEmail ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-primary">
                    Reset link sent
                  </h2>
                  <p className="text-xs sm:text-sm text-secondary-text leading-relaxed">
                    If an account exists for{" "}
                    <span className="font-medium text-primary">{sentEmail}</span>,
                    check your inbox and follow the link to set a new password.
                  </p>
                </div>
                <div className="pt-2">
                  <Link to="/login">
                    <Button variant="secondary" className="w-full">
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      Back to Sign In
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onValidSubmit)}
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

                <HCaptchaField
                  ref={captchaRef}
                  onTokenChange={(token) => {
                    setCaptchaToken(token);
                    if (token) setCaptchaError(null);
                  }}
                  error={captchaError}
                />

                <Button type="submit" isLoading={isSubmitting} className="w-full">
                  {isSubmitting ? "Sending reset link…" : "Send Reset Link"}
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="mt-0 border-t border-border bg-background/60 px-6 py-4 sm:px-8 flex items-center justify-between">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-text hover:text-primary transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Sign In
            </Link>
            <Link
              to="/signup"
              className="text-xs font-medium text-accent hover:underline"
            >
              Create Account
            </Link>
          </CardFooter>
        </Card>
      </div>
    </section>
  );
}
