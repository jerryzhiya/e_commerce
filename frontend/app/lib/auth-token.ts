const AUTH_TOKEN_KEY = "dn_auth_token";
const ADMIN_AUTH_TOKEN_KEY = "dn_admin_auth_token";

export function getStoredAuthToken(): string | null {
  return typeof window === "undefined"
    ? null
    : window.localStorage.getItem(AUTH_TOKEN_KEY);
}

export function storeAuthToken(token: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  }
}

export function clearStoredAuthToken(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

export function getStoredAdminAuthToken(): string | null {
  return typeof window === "undefined"
    ? null
    : window.sessionStorage.getItem(ADMIN_AUTH_TOKEN_KEY);
}

export function storeAdminAuthToken(token: string): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(ADMIN_AUTH_TOKEN_KEY, token);
  }
}

export function clearStoredAdminAuthToken(): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(ADMIN_AUTH_TOKEN_KEY);
  }
}