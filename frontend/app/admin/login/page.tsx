"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import {
  adminLoginAccount,
  authKeys,
  fetchCurrentUser,
  logoutAccount,
} from "@/app/lib/auth.api";

export default function AdminLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [roleError, setRoleError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const { data: currentUser } = useQuery({
    queryKey: authKeys.me(),
    queryFn: fetchCurrentUser,
    retry: false,
  });

  useEffect(() => {
    if (currentUser?.role === "ADMIN") {
      router.replace("/admin");
    }
  }, [currentUser, router]);

  const adminLoginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const user = await adminLoginAccount(credentials);

      if (user.role !== "ADMIN") {
        await logoutAccount();
        queryClient.setQueryData(authKeys.me(), null);
        throw new Error(
          "Access denied. This portal is restricted to authorized D & N administrators."
        );
      }

      return user;
    },
    onSuccess: async (adminUser) => {
      setRoleError(null);
      queryClient.setQueryData(authKeys.me(), adminUser);
      await queryClient.invalidateQueries({ queryKey: authKeys.me() });
      router.replace("/admin");
    },
    onError: (err: Error) => {
      setRoleError(err.message);
    },
  });

  const form = useForm({
    defaultValues: {
      email: "",
      password: "",
    },
    onSubmit: async ({ value }) => {
      setRoleError(null);
      await adminLoginMutation.mutateAsync({
        email: value.email.trim().toLowerCase(),
        password: value.password,
      });
    },
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0D0D0D] px-4 py-12 text-[#F8F7F4]">
      <div className="w-full max-w-md border border-white/15 bg-[#141414] p-8 shadow-2xl sm:p-10">
        <div className="border-b border-white/10 pb-6 text-center">
          <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#B4975A]">
            RESTRICTED MAISON OPERATIONS
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-serif)] text-3xl font-normal tracking-[0.22em] text-[#F8F7F4]">
            D &amp; N
          </h1>
          <p className="mt-1.5 text-[11px] uppercase tracking-[0.2em] text-[#E2DDD5]/70">
            Executive &amp; Atelier Admin Portal
          </p>
        </div>

        <p className="mt-6 border-l-2 border-[#B4975A] bg-white/[0.03] px-3.5 py-2.5 text-xs leading-relaxed text-[#E2DDD5]/80">
          Authorized staff credentials required. Customer storefront accounts cannot sign in here.
        </p>

        {roleError && (
          <div
            role="alert"
            className="mt-5 border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200"
          >
            {roleError}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void form.handleSubmit().catch(() => {
              // Error already captured in roleError state
            });
          }}
          className="mt-6 space-y-5"
        >
          <form.Field
            name="email"
            validators={{
              onChange: ({ value }) =>
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
                  ? "Enter your administrator email address."
                  : undefined,
            }}
          >
            {(field) => (
              <div>
                <label
                  htmlFor={field.name}
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.18em] text-[#E2DDD5]/75"
                >
                  Administrator Email
                </label>
                <input
                  id={field.name}
                  type="email"
                  autoComplete="username"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="admin@dncollections.ng"
                  className="w-full border border-white/15 bg-[#0D0D0D] px-3.5 py-3 text-sm text-[#F8F7F4] placeholder:text-[#6E6A63] focus:border-[#B4975A] focus:outline-none"
                />
                {field.state.meta.errors.length > 0 && (
                  <p className="mt-1 text-xs text-red-400">
                    {field.state.meta.errors[0]}
                  </p>
                )}
              </div>
            )}
          </form.Field>

          <form.Field
            name="password"
            validators={{
              onChange: ({ value }) =>
                value.length < 1 ? "Enter your password." : undefined,
            }}
          >
            {(field) => (
              <div>
                <label
                  htmlFor={field.name}
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.18em] text-[#E2DDD5]/75"
                >
                  Security Passcode
                </label>
                <div className="relative">
                  <input
                    id={field.name}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full border border-white/15 bg-[#0D0D0D] py-3 pl-3.5 pr-11 text-sm text-[#F8F7F4] placeholder:text-[#6E6A63] focus:border-[#B4975A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3.5 text-[#E2DDD5]/65 transition hover:text-[#B4975A]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {field.state.meta.errors.length > 0 && (
                  <p className="mt-1 text-xs text-red-400">
                    {field.state.meta.errors[0]}
                  </p>
                )}
              </div>
            )}
          </form.Field>

          <button
            type="submit"
            disabled={adminLoginMutation.isPending}
            className="w-full bg-[#B4975A] py-3.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#0D0D0D] transition hover:bg-[#c6aa6e] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {adminLoginMutation.isPending
              ? "Verifying Credentials..."
              : "Authenticate Into Portal"}
          </button>
        </form>
      </div>
    </div>
  );
}