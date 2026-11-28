"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authKeys, fetchCurrentUser, logoutAccount } from "@/app/lib/auth.api";
import { AdminDashboard } from "@/app//admin/AdminDashboard";

export default function AdminPortalPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: authKeys.me(),
    queryFn: fetchCurrentUser,
    retry: false,
  });

  useEffect(() => {
    if (!isLoading && (!user || user.role !== "ADMIN")) {
      router.replace("/admin/login");
    }
  }, [user, isLoading, router]);

  if (isLoading || !user || user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0D0D0D] text-[#F8F7F4]">
        <p className="text-[11px] uppercase tracking-[0.24em] text-[#B4975A]">
          Verifying D &amp; N Administrator Session...
        </p>
      </div>
    );
  }

  const handleAdminSignOut = async () => {
    await logoutAccount();
    queryClient.setQueryData(authKeys.me(), null);
    router.replace("/admin/login");
  };

  return (
    <AdminDashboard
      onBackToStorefront={() => {
        void handleAdminSignOut();
      }}
    />
  );
}