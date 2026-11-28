"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccountGateProvider } from "@/app/context/AccountGateContext";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AccountGateProvider>{children}</AccountGateProvider>
    </QueryClientProvider>
  );
}