import * as React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  HCaptchaField,
  type HCaptchaFieldHandle,
} from "@/components/shared/hcaptcha-field";
import { DEPARTMENT_SELECT_OPTIONS, isValidDepartmentId, type DepartmentId } from "@/features/departments";
import {
  ACADEMIC_YEARS,
  YEAR_SEMESTERS,
  type AcademicYear,
  type Semester,
} from "@/types/academic";
import { zodResolver } from "@/lib/zod-resolver";
import { signUpStudent } from "./student-auth.service";

const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, "Full name is required.")
      .min(2, "Enter your full name."),
    registerNumber: z
      .string()
      .trim()
      .min(1, "Register number is required.")
      .min(3, "Enter a valid register number."),
    collegeEmail: z
      .string()
      .trim()
      .min(1, "College email is required.")
      .email("Enter a valid college email address."),
    departmentId: z
      .string()
      .min(1, "Select your department.")
      .refine((val): boolean => isValidDepartmentId(val), "Select a supported department."),
    academicYear: z
      .string()
      .min(1, "Select your academic year."),
    semester: z
      .string()
      .min(1, "Select your current semester."),
    password: z
      .string()
      .min(1, "Password is required.")
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
      .regex(/[a-z]/, "Password must include at least one lowercase letter.")
      .regex(/[0-9]/, "Password must include at least one number."),
    confirmPassword: z
      .string()
      .min(1, "Please confirm your password."),
  })
  .superRefine((data, ctx) => {
    if (!(ACADEMIC_YEARS as readonly string[]).includes(data.academicYear)) {
      ctx.addIssue({
        code: "custom",
        path: ["academicYear"],
        message: "Select a valid academic year.",
      });
    } else {
      const validSemesters = YEAR_SEMESTERS[data.academicYear as AcademicYear];
      if (!(validSemesters as readonly string[]).includes(data.semester)) {
        ctx.addIssue({
          code: "custom",
          path: ["semester"],
          message: `Select a valid semester for ${data.academicYear}.`,
        });
      }
    }

    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

type SignupFormValues = z.infer<typeof signupSchema>;

/**
 * Student Registration page backed by Supabase Auth + `public.profiles`.
 * Public signup is strictly for student accounts; admin accounts are never created here.
 */
export function Signup() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = React.useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null);
  const [captchaError, setCaptchaError] = React.useState<string | null>(null);
  const captchaRef = React.useRef<HCaptchaFieldHandle | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    defaultValues: {
      fullName: "",
      registerNumber: "",
      collegeEmail: "",
      departmentId: "",
      academicYear: "",
      semester: "",
      password: "",
      confirmPassword: "",
    },
    resolver: zodResolver(signupSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const selectedYear = watch("academicYear");
  const selectedSemester = watch("semester");
  const selectedDepartmentId = watch("departmentId");

  const availableSemesters = React.useMemo(() => {
    if ((ACADEMIC_YEARS as readonly string[]).includes(selectedYear)) {
      return YEAR_SEMESTERS[selectedYear as AcademicYear];
    }
    return [];
  }, [selectedYear]);

  React.useEffect(() => {
    if (!selectedYear || !(ACADEMIC_YEARS as readonly string[]).includes(selectedYear)) {
      if (selectedSemester) setValue("semester", "");
      return;
    }
    const valid = YEAR_SEMESTERS[selectedYear as AcademicYear] as readonly string[];
    if (selectedSemester && !valid.includes(selectedSemester)) {
      setValue("semester", "");
    }
  }, [selectedYear, selectedSemester, setValue]);

  const onValidSubmit = async (data: SignupFormValues) => {
    setFormError(null);
    setCaptchaError(null);
    if (!captchaToken) {
      setCaptchaError("Please complete the hCaptcha verification.");
      return;
    }
    try {
      const result = await signUpStudent({
        fullName: data.fullName,
        registerNumber: data.registerNumber,
        collegeEmail: data.collegeEmail,
        departmentId: data.departmentId as DepartmentId,
        academicYear: data.academicYear as AcademicYear,
        semester: data.semester as Semester,
        password: data.password,
        captchaToken,
      });

      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(data.collegeEmail.trim().toLowerCase());
        return;
      }

      navigate("/dashboard", { replace: true });
    } catch (err) {
      captchaRef.current?.reset();
      setFormError(
        err instanceof Error ? err.message : "Unable to create student account.",
      );
    }
  };

  const onInvalidSubmit = () => {
    setFormError("Please fix the highlighted fields before creating your account.");
  };

  return (
    <section className="flex min-h-[calc(100svh-7rem)] items-center justify-center py-6 sm:py-10">
      <div className="w-full max-w-[520px]">
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="px-6 pt-7 pb-5 sm:px-8 sm:pt-8 border-b border-border bg-surface">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" aria-hidden="true" />
              Student Registration
            </div>
            <CardTitle className="text-xl sm:text-2xl">
              Create your student account
            </CardTitle>
            <CardDescription className="text-sm">
              Register with your college details to discover department-eligible hackathons.
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-0 px-6 py-6 sm:px-8">
            {confirmationEmail ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-primary">
                    Verify your college email
                  </h2>
                  <p className="text-xs sm:text-sm text-secondary-text leading-relaxed">
                    We sent a confirmation link to{" "}
                    <span className="font-medium text-primary">{confirmationEmail}</span>.
                    Confirm your email address, then sign in to access your dashboard.
                  </p>
                </div>
                <div className="pt-2">
                  <Link to="/login">
                    <Button className="w-full">
                      Go to Sign In
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Full name"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Ananya Sharma"
                    required
                    {...register("fullName")}
                    error={errors.fullName?.message}
                  />

                  <Input
                    label="Register number"
                    type="text"
                    placeholder="e.g. 22BME041"
                    required
                    {...register("registerNumber")}
                    error={errors.registerNumber?.message}
                  />
                </div>

                <Input
                  label="College email"
                  type="email"
                  autoComplete="email"
                  placeholder="student@university.edu"
                  required
                  {...register("collegeEmail")}
                  error={errors.collegeEmail?.message}
                />

                <Select
                  label="Department"
                  placeholder="Select your department"
                  required
                  options={DEPARTMENT_SELECT_OPTIONS}
                  value={selectedDepartmentId}
                  {...register("departmentId")}
                  error={errors.departmentId?.message}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label="Academic year"
                    placeholder="Select year"
                    required
                    options={ACADEMIC_YEARS}
                    value={selectedYear}
                    {...register("academicYear")}
                    error={errors.academicYear?.message}
                  />

                  <Select
                    label="Semester"
                    placeholder={
                      selectedYear ? "Select semester" : "Select academic year first"
                    }
                    required
                    disabled={availableSemesters.length === 0}
                    options={availableSemesters}
                    value={selectedSemester}
                    {...register("semester")}
                    error={errors.semester?.message}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Password"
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
                    label="Confirm password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    required
                    {...register("confirmPassword")}
                    error={errors.confirmPassword?.message}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-secondary-text hover:text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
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
                </div>

                <HCaptchaField
                  ref={captchaRef}
                  onTokenChange={(token) => {
                    setCaptchaToken(token);
                    if (token) setCaptchaError(null);
                  }}
                  error={captchaError}
                />

                <Button type="submit" isLoading={isSubmitting} className="w-full">
                  {isSubmitting ? (
                    "Creating account…"
                  ) : (
                    <>
                      Create Account
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="mt-0 border-t border-border bg-background/60 px-6 py-4 sm:px-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-secondary-text">
              Already have an account?{" "}
              <Link to="/login" className="font-medium text-accent hover:underline">
                Sign in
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
