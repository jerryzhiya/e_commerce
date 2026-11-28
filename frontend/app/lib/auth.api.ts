import { AxiosError } from "axios";
import {
  clearStoredAdminAuthToken,
  clearStoredAuthToken,
  storeAdminAuthToken,
  storeAuthToken,
} from "@/app/lib/auth-token";
import { getApiErrorMessage, http } from "@/app/lib/axios";

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN";
  tier: "ATELIER_MEMBER" | "PRIVATE_CLIENT" | "VIC";
  wishlistIds: string[];
  createdAt: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  password: string;
}

export interface PasswordActionResult {
  message: string;
}

interface AuthResponse {
  success: boolean;
  message?: string;
  data?: {
    user: PublicUser;
    token?: string;
  };
}

interface PasswordActionResponse {
  success?: boolean;
  message?: string;
}

export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
};

function unwrapUser(payload: AuthResponse, fallbackError: string): PublicUser {
  if (!payload.success || !payload.data?.user) {
    throw new Error(payload.message ?? fallbackError);
  }
  return payload.data.user;
}

function unwrapAuthenticatedUser(
  payload: AuthResponse,
  fallbackError: string,
  isAdmin = false
): PublicUser {
  const user = unwrapUser(payload, fallbackError);
  if (!payload.data?.token) {
    throw new Error("Sign-in response did not include an authentication token.");
  }
  if (isAdmin) {
    storeAdminAuthToken(payload.data.token);
  } else {
    storeAuthToken(payload.data.token);
  }
  return user;
}

export async function fetchCurrentUser(): Promise<PublicUser | null> {
  try {
    const { data } = await http.get<AuthResponse>("/api/auth/me");
    return unwrapUser(data, "Unable to load account session.");
  } catch (error) {
    if (error instanceof AxiosError && error.response?.status === 401) {
      clearStoredAuthToken();
      clearStoredAdminAuthToken();
      return null;
    }
    throw new Error(getApiErrorMessage(error, "Unable to verify session."));
  }
}

export async function registerAccount(
  input: RegisterPayload
): Promise<PublicUser> {
  try {
    const { data } = await http.post<AuthResponse>("/api/auth/register", input);
    return unwrapAuthenticatedUser(data, "Unable to create account.", false);
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Registration failed."));
  }
}

export async function loginAccount(input: LoginPayload): Promise<PublicUser> {
  try {
    const { data } = await http.post<AuthResponse>("/api/auth/login", input);
    return unwrapAuthenticatedUser(data, "Unable to sign in.", false);
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Sign-in failed."));
  }
}

export async function adminLoginAccount(
  input: LoginPayload
): Promise<PublicUser> {
  try {
    const { data } = await http.post<AuthResponse>(
      "/api/auth/admin/login",
      input
    );
    return unwrapAuthenticatedUser(
      data,
      "Unable to sign in to Admin Portal.",
      true
    );
  } catch (error) {
    throw new Error(
      getApiErrorMessage(error, "Administrator sign-in failed.")
    );
  }
}

export async function requestPasswordReset(
  input: ForgotPasswordPayload
): Promise<PasswordActionResult> {
  try {
    const { data } = await http.post<PasswordActionResponse>(
      "/api/auth/forgot-password",
      { email: input.email.trim().toLowerCase() }
    );

    if (data && data.success === false) {
      throw new Error(
        data.message ?? "Unable to send password reset instructions."
      );
    }

    return {
      message:
        data?.message ??
        "If an account exists for that email address, reset instructions have been sent.",
    };
  } catch (error) {
    throw new Error(
      getApiErrorMessage(error, "Unable to request a password reset.")
    );
  }
}

export async function resetAccountPassword(
  input: ResetPasswordPayload
): Promise<PasswordActionResult> {
  try {
    const { data } = await http.post<PasswordActionResponse>(
      "/api/auth/reset-password",
      {
        token: input.token.trim(),
        password: input.password,
      }
    );

    if (data && data.success === false) {
      throw new Error(data.message ?? "Unable to reset password.");
    }

    return {
      message:
        data?.message ??
        "Your password has been updated. You can now sign in with your new password.",
    };
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Unable to reset password."));
  }
}

export async function logoutAccount(): Promise<void> {
  try {
    await http.post("/api/auth/logout");
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Unable to sign out."));
  } finally {
    clearStoredAuthToken();
    clearStoredAdminAuthToken();
  }
}