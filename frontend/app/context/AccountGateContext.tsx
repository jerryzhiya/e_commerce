"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  authKeys,
  fetchCurrentUser,
  logoutAccount,
  type PublicUser,
} from "@/app/lib/auth.api";
import { AccountAuthModal } from "@/app/components/AccountAuthModal";

export type AuthModalMode = "create" | "signin";

interface PendingAction {
  run: (user: PublicUser) => void | Promise<void>;
  reason?: string;
}

interface AccountGateContextValue {
  user: PublicUser | null;
  isAuthenticated: boolean;
  isLoadingUser: boolean;
  openAuthModal: (mode?: AuthModalMode, reason?: string) => void;
  closeAuthModal: () => void;
  requireAccountAction: (
    action: (user: PublicUser) => void | Promise<void>,
    options?: { mode?: AuthModalMode; reason?: string }
  ) => void;
  logout: () => Promise<void>;
  isLoggingOut: boolean;
}

const AccountGateContext = createContext<AccountGateContextValue | null>(null);

export function AccountGateProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user = null, isLoading: isLoadingUser } = useQuery({
    queryKey: authKeys.me(),
    queryFn: fetchCurrentUser,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthModalMode>("create");
  const [modalRevision, setModalRevision] = useState(0);
  const [reason, setReason] = useState<string | undefined>(undefined);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const logoutMutation = useMutation({
    mutationFn: logoutAccount,
    onSuccess: () => {
      queryClient.setQueryData(authKeys.me(), null);
      queryClient.invalidateQueries({ queryKey: authKeys.me() });
    },
  });

  const openAuthModal = useCallback(
    (nextMode: AuthModalMode = "create", nextReason?: string) => {
      setModalRevision((revision) => revision + 1);
      setMode(nextMode);
      setReason(nextReason);
      setIsOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
    setPendingAction(null);
    setReason(undefined);
  }, []);

  const requireAccountAction = useCallback(
    (
      action: (currentUser: PublicUser) => void | Promise<void>,
      options?: { mode?: AuthModalMode; reason?: string }
    ) => {
      if (user) {
        void action(user);
        return;
      }

      setPendingAction({ run: action, reason: options?.reason });
      setModalRevision((revision) => revision + 1);
      setMode(options?.mode ?? "create");
      setReason(
        options?.reason ??
          "Create a D & N client account or sign in to add pieces to your shopping bag and proceed to checkout."
      );
      setIsOpen(true);
    },
    [user]
  );

  const handleAuthenticated = useCallback(
    async (authenticatedUser: PublicUser) => {
      queryClient.setQueryData(authKeys.me(), authenticatedUser);
      await queryClient.invalidateQueries({ queryKey: authKeys.me() });

      const queued = pendingAction;
      setIsOpen(false);
      setPendingAction(null);
      setReason(undefined);

      if (queued) {
        await queued.run(authenticatedUser);
      }
    },
    [pendingAction, queryClient]
  );

  const logout = useCallback(async () => {
    await logoutMutation.mutateAsync();
  }, [logoutMutation]);

  return (
    <AccountGateContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoadingUser,
        openAuthModal,
        closeAuthModal,
        requireAccountAction,
        logout,
        isLoggingOut: logoutMutation.isPending,
      }}
    >
      {children}
      <AccountAuthModal
        key={modalRevision}
        isOpen={isOpen}
        mode={mode}
        reason={reason}
        onModeChange={setMode}
        onClose={closeAuthModal}
        onAuthenticated={handleAuthenticated}
      />
    </AccountGateContext.Provider>
  );
}

export function useAccountGate() {
  const ctx = useContext(AccountGateContext);
  if (!ctx) {
    throw new Error("useAccountGate must be used within an AccountGateProvider");
  }
  return ctx;
}