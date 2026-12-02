import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider, ToastContainer } from "@/components/shared/toast";
import { StudentAuthProvider } from "@/features/auth/student-auth-context";

/**
 * TanStack Query client configured with conservative, production-sensible defaults.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <StudentAuthProvider>
        <ToastProvider>
          {children}
          <ToastContainer />
        </ToastProvider>
      </StudentAuthProvider>
    </QueryClientProvider>
  );
}
