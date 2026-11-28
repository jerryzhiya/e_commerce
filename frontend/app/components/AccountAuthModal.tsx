"use client";

import React, { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import {
  loginAccount,
  registerAccount,
  requestPasswordReset,
  resetAccountPassword,
  type PublicUser,
} from "@/app/lib/auth.api";
import type { AuthModalMode } from "@/app/context/AccountGateContext";

type AuthViewMode = AuthModalMode | "forgot" | "reset";

interface AccountAuthModalProps {
  isOpen: boolean;
  mode: AuthModalMode;
  initialResetToken?: string;
  reason?: string;
  onModeChange: (mode: AuthModalMode) => void;
  onClose: () => void;
  onAuthenticated: (user: PublicUser) => void | Promise<void>;
}

function EyeIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5-9.5-6.5-9.5-6.5Z" />
      <circle cx="12" cy="12" r="2.75" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 5.2A10.7 10.7 0 0 1 12 5c6 0 9.5 7 9.5 7a17.5 17.5 0 0 1-3.3 4.3" />
      <path d="M6.6 6.7A17.7 17.7 0 0 0 2.5 12s3.5 7 9.5 7a9.6 9.6 0 0 0 4.3-1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  visible: boolean;
  onToggleVisibility: () => void;
  onBlur: () => void;
  onChange: (value: string) => void;
  error?: string;
}

function PasswordInputWithToggle({
  id,
  label,
  value,
  placeholder,
  visible,
  onToggleVisibility,
  onBlur,
  onChange,
  error,
}: PasswordInputProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63]"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onBlur={onBlur}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full border border-[#E2DDD5] bg-white py-2.5 pl-3 pr-10 text-sm text-[#0D0D0D] placeholder:text-[#6E6A63]/60 focus:border-[#B4975A] focus:outline-none"
        />
        <button
          type="button"
          onClick={onToggleVisibility}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-2.5 inline-flex h-7 w-7 items-center justify-center text-[#6E6A63] transition hover:text-[#0D0D0D]"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

export function AccountAuthModal({
  isOpen,
  mode,
  initialResetToken,
  reason,
  onModeChange,
  onClose,
  onAuthenticated,
}: AccountAuthModalProps) {
  const [view, setView] = useState<AuthViewMode>(
    initialResetToken ? "reset" : mode
  );
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const registerMutation = useMutation({
    mutationFn: registerAccount,
    onSuccess: async (user) => {
      await onAuthenticated(user);
    },
  });

  const loginMutation = useMutation({
    mutationFn: loginAccount,
    onSuccess: async (user) => {
      await onAuthenticated(user);
    },
  });

  const forgotPasswordMutation = useMutation({
    mutationFn: requestPasswordReset,
    onSuccess: (res) => {
      setInfoBanner(res.message);
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: resetAccountPassword,
    onSuccess: (res) => {
      registerMutation.reset();
      loginMutation.reset();
      forgotPasswordMutation.reset();
      setShowRegisterPassword(false);
      setShowLoginPassword(false);
      setShowResetPassword(false);
      setInfoBanner(res.message);
      setView("signin");
      onModeChange("signin");
      setShowResetPassword(false);
    },
  });

  const registerForm = useForm({
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
    },
    onSubmit: ({ value }) => {
      setInfoBanner(null);
      registerMutation.mutate({
        fullName: value.fullName.trim(),
        email: value.email.trim(),
        phone: value.phone.trim() || undefined,
        password: value.password,
      });
    },
  });

  const loginForm = useForm({
    defaultValues: {
      email: "",
      password: "",
    },
    onSubmit: ({ value }) => {
      setInfoBanner(null);
      loginMutation.mutate({
        email: value.email.trim(),
        password: value.password,
      });
    },
  });

  const forgotForm = useForm({
    defaultValues: {
      email: "",
    },
    onSubmit: ({ value }) => {
      setInfoBanner(null);
      forgotPasswordMutation.mutate({
        email: value.email.trim(),
      });
    },
  });

  const resetForm = useForm({
    defaultValues: {
      token: initialResetToken ?? "",
      password: "",
      confirmPassword: "",
    },
    onSubmit: ({ value }) => {
      setInfoBanner(null);
      resetPasswordMutation.mutate({
        token: value.token.trim(),
        password: value.password,
      });
    },
  });

  const resetTransientAuthState = () => {
    registerMutation.reset();
    loginMutation.reset();
    forgotPasswordMutation.reset();
    resetPasswordMutation.reset();
    setShowRegisterPassword(false);
    setShowLoginPassword(false);
    setShowResetPassword(false);
  };

  const changeView = (nextView: AuthViewMode) => {
    resetTransientAuthState();
    setInfoBanner(null);
    setView(nextView);
    if (nextView === "create" || nextView === "signin") {
      onModeChange(nextView);
    }
  };

  if (!isOpen) return null;

  const isSubmitting =
    registerMutation.isPending ||
    loginMutation.isPending ||
    forgotPasswordMutation.isPending ||
    resetPasswordMutation.isPending;

  const serverError =
    view === "create"
      ? registerMutation.error?.message
      : view === "signin"
        ? loginMutation.error?.message
        : view === "forgot"
          ? forgotPasswordMutation.error?.message
          : resetPasswordMutation.error?.message;

  const headingTitle =
    view === "create"
      ? "Create Client Account"
      : view === "signin"
        ? "Sign In to D & N"
        : view === "forgot"
          ? "Forgot Password"
          : "Reset Password";

  const switchToPrimaryMode = (nextMode: AuthModalMode) => {
    changeView(nextMode);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dn-auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0D0D]/65 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md border border-[#E2DDD5] bg-[#F8F7F4] p-7 text-[#0D0D0D] shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#B4975A]">
              D &amp; N — Home of Luxury Collections
            </p>
            <h2
              id="dn-auth-modal-title"
              className="mt-1.5 font-[family-name:var(--font-serif)] text-2xl font-normal tracking-tight text-[#0D0D0D]"
            >
              {headingTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="border border-[#E2DDD5] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#6E6A63] transition hover:border-[#0D0D0D] hover:text-[#0D0D0D]"
          >
            Close
          </button>
        </div>

        <p className="mb-5 border-l-2 border-[#B4975A] bg-white/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#6E6A63]">
          {view === "forgot"
            ? "Enter the email address on your D & N client account and we will send password reset instructions."
            : view === "reset"
              ? "Enter your reset token and choose a new password of at least 8 characters."
              : (reason ??
                "An account is required before adding garments to your shopping bag or completing checkout.")}
        </p>

        {(view === "create" || view === "signin") && (
          <div className="mb-6 grid grid-cols-2 border border-[#E2DDD5] bg-white p-1 text-[10px] uppercase tracking-[0.18em]">
            <button
              type="button"
              onClick={() => switchToPrimaryMode("create")}
              className={`py-2.5 transition ${
                view === "create"
                  ? "bg-[#0D0D0D] font-semibold text-[#F8F7F4]"
                  : "text-[#6E6A63] hover:text-[#0D0D0D]"
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => switchToPrimaryMode("signin")}
              className={`py-2.5 transition ${
                view === "signin"
                  ? "bg-[#0D0D0D] font-semibold text-[#F8F7F4]"
                  : "text-[#6E6A63] hover:text-[#0D0D0D]"
              }`}
            >
              Sign In
            </button>
          </div>
        )}

        {infoBanner && (
          <div
            role="status"
            className="mb-4 border border-[#B4975A] bg-white px-3.5 py-2.5 text-xs text-[#0D0D0D]"
          >
            {infoBanner}
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="mb-4 border border-red-400 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {serverError}
          </div>
        )}

        {view === "create" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void registerForm.handleSubmit();
            }}
            className="space-y-4"
          >
            <registerForm.Field
              name="fullName"
              validators={{
                onChange: ({ value }) =>
                  value.trim().length < 2
                    ? "Enter your full name (at least 2 characters)."
                    : undefined,
              }}
            >
              {(field) => (
                <div>
                  <label
                    htmlFor={field.name}
                    className="mb-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63]"
                  >
                    Full Name
                  </label>
                  <input
                    id={field.name}
                    type="text"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Amaka Nwosu"
                    className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-sm text-[#0D0D0D] placeholder:text-[#6E6A63]/60 focus:border-[#B4975A] focus:outline-none"
                  />
                  {field.state.meta.errors.length > 0 && (
                    <p className="mt-1 text-xs text-red-700">
                      {field.state.meta.errors[0]}
                    </p>
                  )}
                </div>
              )}
            </registerForm.Field>

            <registerForm.Field
              name="email"
              validators={{
                onChange: ({ value }) =>
                  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
                    ? "Enter a valid email address."
                    : undefined,
              }}
            >
              {(field) => (
                <div>
                  <label
                    htmlFor={field.name}
                    className="mb-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63]"
                  >
                    Email Address
                  </label>
                  <input
                    id={field.name}
                    type="email"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="amaka@example.com"
                    className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-sm text-[#0D0D0D] placeholder:text-[#6E6A63]/60 focus:border-[#B4975A] focus:outline-none"
                  />
                  {field.state.meta.errors.length > 0 && (
                    <p className="mt-1 text-xs text-red-700">
                      {field.state.meta.errors[0]}
                    </p>
                  )}
                </div>
              )}
            </registerForm.Field>

            <registerForm.Field name="phone">
              {(field) => (
                <div>
                  <label
                    htmlFor={field.name}
                    className="mb-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63]"
                  >
                    Phone Number (Optional)
                  </label>
                  <input
                    id={field.name}
                    type="tel"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="+234 803 000 0000"
                    className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-sm text-[#0D0D0D] placeholder:text-[#6E6A63]/60 focus:border-[#B4975A] focus:outline-none"
                  />
                </div>
              )}
            </registerForm.Field>

            <registerForm.Field
              name="password"
              validators={{
                onChange: ({ value }) =>
                  value.length < 8
                    ? "Password must be at least 8 characters."
                    : undefined,
              }}
            >
              {(field) => (
                <PasswordInputWithToggle
                  id={field.name}
                  label="Password"
                  value={field.state.value}
                  placeholder="Minimum 8 characters"
                  visible={showRegisterPassword}
                  onToggleVisibility={() =>
                    setShowRegisterPassword((prev) => !prev)
                  }
                  onBlur={field.handleBlur}
                  onChange={field.handleChange}
                  error={
                    field.state.meta.errors.length > 0
                      ? String(field.state.meta.errors[0])
                      : undefined
                  }
                />
              )}
            </registerForm.Field>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#0D0D0D] py-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {registerMutation.isPending
                ? "Creating Account..."
                : "Create Account & Continue"}
            </button>
          </form>
        )}

        {view === "signin" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void loginForm.handleSubmit();
            }}
            className="space-y-4"
          >
            <loginForm.Field
              name="email"
              validators={{
                onChange: ({ value }) =>
                  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
                    ? "Enter a valid email address."
                    : undefined,
              }}
            >
              {(field) => (
                <div>
                  <label
                    htmlFor={field.name}
                    className="mb-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63]"
                  >
                    Email Address
                  </label>
                  <input
                    id={field.name}
                    type="email"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="amaka@example.com"
                    className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-sm text-[#0D0D0D] placeholder:text-[#6E6A63]/60 focus:border-[#B4975A] focus:outline-none"
                  />
                  {field.state.meta.errors.length > 0 && (
                    <p className="mt-1 text-xs text-red-700">
                      {field.state.meta.errors[0]}
                    </p>
                  )}
                </div>
              )}
            </loginForm.Field>

            <loginForm.Field
              name="password"
              validators={{
                onChange: ({ value }) =>
                  value.length < 1 ? "Enter your password." : undefined,
              }}
            >
              {(field) => (
                <PasswordInputWithToggle
                  id={field.name}
                  label="Password"
                  value={field.state.value}
                  placeholder="Your password"
                  visible={showLoginPassword}
                  onToggleVisibility={() => setShowLoginPassword((prev) => !prev)}
                  onBlur={field.handleBlur}
                  onChange={field.handleChange}
                  error={
                    field.state.meta.errors.length > 0
                      ? String(field.state.meta.errors[0])
                      : undefined
                  }
                />
              )}
            </loginForm.Field>

            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => changeView("forgot")}
                className="text-[#6E6A63] underline underline-offset-4 transition hover:text-[#0D0D0D]"
              >
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => changeView("reset")}
                className="text-[#6E6A63] transition hover:text-[#B4975A]"
              >
                Have a reset token?
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#0D0D0D] py-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loginMutation.isPending ? "Signing In..." : "Sign In & Continue"}
            </button>
          </form>
        )}

        {view === "forgot" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void forgotForm.handleSubmit();
            }}
            className="space-y-4"
          >
            <forgotForm.Field
              name="email"
              validators={{
                onChange: ({ value }) =>
                  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
                    ? "Enter a valid email address."
                    : undefined,
              }}
            >
              {(field) => (
                <div>
                  <label
                    htmlFor={field.name}
                    className="mb-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63]"
                  >
                    Account Email Address
                  </label>
                  <input
                    id={field.name}
                    type="email"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="amaka@example.com"
                    className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-sm text-[#0D0D0D] placeholder:text-[#6E6A63]/60 focus:border-[#B4975A] focus:outline-none"
                  />
                  {field.state.meta.errors.length > 0 && (
                    <p className="mt-1 text-xs text-red-700">
                      {field.state.meta.errors[0]}
                    </p>
                  )}
                </div>
              )}
            </forgotForm.Field>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#0D0D0D] py-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {forgotPasswordMutation.isPending
                ? "Sending Instructions..."
                : "Send Reset Instructions"}
            </button>

            <div className="flex items-center justify-between pt-1 text-[11px]">
              <button
                type="button"
                onClick={() => switchToPrimaryMode("signin")}
                className="text-[#6E6A63] underline underline-offset-4 hover:text-[#0D0D0D]"
              >
                Back to Sign In
              </button>
              <button
                type="button"
                onClick={() => changeView("reset")}
                className="text-[#6E6A63] hover:text-[#B4975A]"
              >
                Enter reset token
              </button>
            </div>
          </form>
        )}

        {view === "reset" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void resetForm.handleSubmit();
            }}
            className="space-y-4"
          >
            <resetForm.Field
              name="token"
              validators={{
                onChange: ({ value }) =>
                  value.trim().length < 6
                    ? "Enter your password reset token."
                    : undefined,
              }}
            >
              {(field) => (
                <div>
                  <label
                    htmlFor={field.name}
                    className="mb-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63]"
                  >
                    Reset Token
                  </label>
                  <input
                    id={field.name}
                    type="text"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Paste reset token"
                    className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-sm text-[#0D0D0D] placeholder:text-[#6E6A63]/60 focus:border-[#B4975A] focus:outline-none"
                  />
                  {field.state.meta.errors.length > 0 && (
                    <p className="mt-1 text-xs text-red-700">
                      {field.state.meta.errors[0]}
                    </p>
                  )}
                </div>
              )}
            </resetForm.Field>

            <resetForm.Field
              name="password"
              validators={{
                onChange: ({ value }) =>
                  value.length < 8
                    ? "New password must be at least 8 characters."
                    : undefined,
              }}
            >
              {(field) => (
                <PasswordInputWithToggle
                  id={field.name}
                  label="New Password"
                  value={field.state.value}
                  placeholder="Minimum 8 characters"
                  visible={showResetPassword}
                  onToggleVisibility={() => setShowResetPassword((prev) => !prev)}
                  onBlur={field.handleBlur}
                  onChange={field.handleChange}
                  error={
                    field.state.meta.errors.length > 0
                      ? String(field.state.meta.errors[0])
                      : undefined
                  }
                />
              )}
            </resetForm.Field>

            <resetForm.Field
              name="confirmPassword"
              validators={{
                onChange: ({ value, fieldApi }) => {
                  const nextPwd = fieldApi.form.getFieldValue("password");
                  if (value !== nextPwd) {
                    return "Passwords do not match.";
                  }
                  return undefined;
                },
              }}
            >
              {(field) => (
                <PasswordInputWithToggle
                  id={field.name}
                  label="Confirm New Password"
                  value={field.state.value}
                  placeholder="Re-enter new password"
                  visible={showResetPassword}
                  onToggleVisibility={() => setShowResetPassword((prev) => !prev)}
                  onBlur={field.handleBlur}
                  onChange={field.handleChange}
                  error={
                    field.state.meta.errors.length > 0
                      ? String(field.state.meta.errors[0])
                      : undefined
                  }
                />
              )}
            </resetForm.Field>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#0D0D0D] py-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resetPasswordMutation.isPending
                ? "Updating Password..."
                : "Update Password"}
            </button>

            <div className="pt-1 text-center text-[11px]">
              <button
                type="button"
                onClick={() => switchToPrimaryMode("signin")}
                className="text-[#6E6A63] underline underline-offset-4 hover:text-[#0D0D0D]"
              >
                Back to Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}