import * as React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react";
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
import { zodResolver } from "@/lib/zod-resolver";
import { useStudentAuth } from "./student-auth-context";
import { updateStudentPassword } from "./student-auth.service";

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(1, "New password is required.")
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
      .regex(/[a-z]/, "Password must include at least one lowercase letter.")
      .regex(/[0-9]/, "Password must include at least one number."),
    confirmPassword: z
      .string()
      .min(1, "Please confirm your new password."),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

/**
 * Student Password Reset page (`/reset-password`).
 * Completes Supabase password recovery after following the emailed reset link.
 */
export function ResetPassword() {
  const { isLoading, isAuthenticated } = useStudentAuth();
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordForm>({
    defaultValues: { password: "", confirmPassword: "" },
    resolver: zodResolver(resetPasswordSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const onValidSubmit = async (data: ResetPasswordForm) => {
    setFormError(null);
    try {
      await updateStudentPassword(data.password);
      setResetSuccess(true);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to reset password.",
      );
    }
  };

  return (
    <section className="flex min-h-[calc(100svh-7rem)] items-start sm:items-center justify-center py-6 sm:py-10">
      <div className="w-full max-w-[440px]">
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="px-6 pt-7 pb-5 sm:px-8 sm:pt-8 border-b border-border bg-surface">
            <div className="inline-flex w-fit items-center gap-1.5 rounded border border-[#D6B4AA] bg-accent-tint px-2.5 py-0.5 font-mono text-[11px] font-medium text-accent mb-2">
              <KeyRound className="w-3 h-3" aria-hidden="true" />
              Set New Password
            </div>
            <CardTitle className="font-serif text-2xl font-medium">
              Choose a new password
            </CardTitle>
            <CardDescription className="text-sm">
              Enter and confirm your new password for HackHub Campus.
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-0 px-6 py-6 sm:px-8">
            {isLoading ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-accent" aria-hidden="true" />
                <p className="text-xs text-secondary-text">
                  Verifying recovery link…
                </p>
              </div>
            ) : resetSuccess ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-primary">
                    Password updated
                  </h2>
                  <p className="text-xs sm:text-sm text-secondary-text leading-relaxed">
                    Your password has been reset successfully. You can now continue to your dashboard.
                  </p>
                </div>
                <div className="pt-2">
                  <Link to="/dashboard">
                    <Button className="w-full">
                      Continue to Dashboard
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </div>
            ) : !isAuthenticated ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
                  <AlertCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-primary">
                    Reset link expired or missing
                  </h2>
                  <p className="text-xs sm:text-sm text-secondary-text leading-relaxed">
                    Request a new password reset link to verify your identity.
                  </p>
                </div>
                <div className="pt-2">
                  <Link to="/forgot-password">
                    <Button variant="secondary" className="w-full">
                      Request New Reset Link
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
                  label="New password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  required
                  {...register("password")}
                  error={errors.password?.message}
                  helperText={
                    errors.password
                      ? undefined
                      : "Min 8 chars with uppercase, lowercase, and number."
                  }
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

                <Input
                  label="Confirm new password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  required
                  {...register("confirmPassword")}
                  error={errors.confirmPassword?.message}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-secondary-text hover:text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      aria-label={
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                      }
                      aria-pressed={showConfirmPassword}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  }
                />

                <Button type="submit" isLoading={isSubmitting} className="w-full">
                  {isSubmitting ? "Updating password…" : "Update Password"}
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="mt-0 border-t border-border bg-background/60 px-6 py-4 sm:px-8 flex items-center justify-between">
            <Link
              to="/login"
              className="text-xs font-medium text-secondary-text hover:text-primary transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-accent hover:underline"
            >
              Request another link
            </Link>
          </CardFooter>
        </Card>
      </div>
    </section>
  );
}
