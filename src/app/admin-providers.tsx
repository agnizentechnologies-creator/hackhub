import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider, ToastContainer } from "@/components/shared/toast";
import { AdminAuthProvider } from "@/features/auth/admin-auth-context";

const adminQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 1000 * 60 * 5,
      refetchOnWindowFocus: false,
    },
  },
});

export function AdminProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={adminQueryClient}>
      <AdminAuthProvider>
        <ToastProvider>
          {children}
          <ToastContainer />
        </ToastProvider>
      </AdminAuthProvider>
    </QueryClientProvider>
  );
}
