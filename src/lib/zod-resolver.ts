import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";
import type * as z from "zod";

/**
 * Minimal React Hook Form resolver for Zod v4 schemas without requiring `@hookform/resolvers`.
 */
export function zodResolver<TFieldValues extends FieldValues>(
  schema: z.ZodType<TFieldValues>,
): Resolver<TFieldValues> {
  return async (values) => {
    const result = schema.safeParse(values);

    if (result.success) {
      return {
        values: result.data,
        errors: {},
      };
    }

    const errors: FieldErrors<TFieldValues> = {};
    for (const issue of result.error.issues) {
      const path = issue.path[0] as keyof TFieldValues | undefined;
      if (path && !errors[path]) {
        (errors as Record<string, { type: string; message: string }>)[String(path)] = {
          type: issue.code,
          message: issue.message,
        };
      }
    }

    return {
      values: {},
      errors,
    };
  };
}
