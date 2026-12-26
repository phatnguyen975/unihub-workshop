import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isOnlineSnapshot, subscribeToConnectivity } from "@/shared/platform";
import { ApiError } from "@/shared/transport";
import type { AuthSessionStore } from "../data/local";
import type {
  AvatarFileInput,
  ChangePasswordInput,
  ListSessionsParams,
  SessionsPage,
  UpdateProfileInput,
} from "../model/accountTypes";
import type {
  AuthNotice,
  AuthSessionResponse,
  AuthState,
  AuthUser,
  CachedStaffUser,
  LoginCredentials,
  PasswordResetInput,
  TemporaryPasswordChangeInput,
} from "../model/authTypes";
import type { AuthService } from "./authService";

function toCachedStaffUser(user: AuthUser): CachedStaffUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: "STAFF",
    ...(user.phoneNumber ? { phoneNumber: user.phoneNumber } : {}),
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    ...(user.lastLoginAt ? { lastLoginAt: user.lastLoginAt } : {}),
    ...(user.organizationId ? { organizationId: user.organizationId } : {}),
  };
}

export interface AuthContextValue {
  readonly state: AuthState;
  signIn(credentials: LoginCredentials): Promise<void>;
  submitTemporaryPassword(
    input: Omit<TemporaryPasswordChangeInput, "email" | "currentPassword">,
  ): Promise<void>;
  requestPasswordResetOtp(email: string): Promise<void>;
  resetPassword(input: PasswordResetInput): Promise<void>;
  cancelTemporaryPassword(): void;
  signOut(): Promise<void>;
  clearNotice(): void;
  retryRestore(): Promise<void>;
  refreshProfile(): Promise<AuthUser>;
  updateProfile(input: UpdateProfileInput): Promise<AuthUser>;
  uploadAvatar(file: AvatarFileInput): Promise<AuthUser>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  listSessions(params?: ListSessionsParams): Promise<SessionsPage>;
  revokeSession(sessionId: string): Promise<void>;
  revokeOtherSessions(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  readonly authService: AuthService;
  readonly sessionStore: AuthSessionStore;
  readonly onSessionExpiredRef?: { current: (() => void) | null };
  readonly children: ReactNode;
}

function isNetworkFailure(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.isNetworkError || error.status === 0)
  );
}

function isUnavailableForRestore(error: unknown): boolean {
  return (
    isNetworkFailure(error) ||
    (error instanceof ApiError && error.status >= 500 && error.status <= 599)
  );
}

function isTemporaryPasswordError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 403 &&
    error.type === "urn:unihub:error:temporary-password"
  );
}

export function AuthProvider({
  authService,
  sessionStore,
  onSessionExpiredRef,
  children,
}: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "initializing" });
  const tempPasswordRef = useRef<{
    email: string;
    currentPassword: string;
  } | null>(null);

  const setUnauthenticated = useCallback(
    async (notice?: AuthNotice) => {
      tempPasswordRef.current = null;
      await sessionStore.clearAuthSession();
      queryClient.clear();
      setState(
        notice
          ? { status: "unauthenticated", notice }
          : { status: "unauthenticated" },
      );
    },
    [queryClient, sessionStore],
  );

  const acceptSessionOrRejectRole = useCallback(
    async (session: AuthSessionResponse): Promise<void> => {
      if (session.user.role !== "STAFF") {
        // Best-effort revocation to avoid leaving orphaned sessions (OQ-01 = A).
        void authService
          .logout(session.refreshToken, session.accessToken)
          .catch(() => undefined);
        tempPasswordRef.current = null;
        setState({
          status: "unauthenticated",
          notice: { kind: "unsupported-role" },
        });
        return;
      }

      tempPasswordRef.current = null;
      await sessionStore.saveTokens({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });
      await sessionStore.saveCachedUser(toCachedStaffUser(session.user));
      setState({
        status: "authenticated",
        user: session.user,
        isOfflineRestored: false,
      });
    },
    [authService, sessionStore],
  );

  const restoreSession = useCallback(async () => {
    const [accessToken, refreshToken] = await Promise.all([
      sessionStore.getAccessToken(),
      sessionStore.getRefreshToken(),
    ]);

    if (!accessToken || !refreshToken) {
      setState({ status: "unauthenticated" });
      return;
    }

    try {
      const user = await authService.getMe();
      if (user.role !== "STAFF") {
        void authService
          .logout(refreshToken, accessToken)
          .catch(() => undefined);
        await setUnauthenticated({ kind: "unsupported-role" });
        return;
      }
      await sessionStore.saveCachedUser(toCachedStaffUser(user));
      setState({
        status: "authenticated",
        user,
        isOfflineRestored: false,
      });
    } catch (error) {
      if (isUnavailableForRestore(error)) {
        const cachedUser = await sessionStore.getCachedUser();
        if (cachedUser) {
          setState({
            status: "authenticated",
            user: cachedUser,
            isOfflineRestored: true,
          });
          return;
        }
        setState({ status: "unauthenticated" });
        return;
      }
      await setUnauthenticated({ kind: "session-expired" });
    }
  }, [authService, sessionStore, setUnauthenticated]);

  useEffect(() => {
    if (onSessionExpiredRef) {
      onSessionExpiredRef.current = () => {
        void setUnauthenticated({ kind: "session-expired" });
      };
    }
    return () => {
      if (onSessionExpiredRef) {
        onSessionExpiredRef.current = null;
      }
    };
  }, [onSessionExpiredRef, setUnauthenticated]);

  useEffect(() => {
    if (state.status !== "authenticated" || !state.isOfflineRestored) {
      return;
    }
    let revalidating = false;
    return subscribeToConnectivity((snapshot) => {
      if (!isOnlineSnapshot(snapshot) || revalidating) {
        return;
      }
      revalidating = true;
      void restoreSession().finally(() => {
        revalidating = false;
      });
    });
  }, [restoreSession, state]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void restoreSession();
    }, 0);
    return () => clearTimeout(timer);
  }, [restoreSession]);

  const signIn = useCallback(
    async (credentials: LoginCredentials) => {
      try {
        const session = await authService.login(credentials);
        await acceptSessionOrRejectRole(session);
      } catch (error) {
        if (isTemporaryPasswordError(error)) {
          tempPasswordRef.current = {
            email: credentials.email,
            currentPassword: credentials.password,
          };
          setState({
            status: "temporary-password-required",
            email: credentials.email,
            currentPassword: credentials.password,
          });
          return;
        }
        throw error;
      }
    },
    [acceptSessionOrRejectRole, authService],
  );

  const submitTemporaryPassword = useCallback(
    async (
      input: Omit<TemporaryPasswordChangeInput, "email" | "currentPassword">,
    ) => {
      const pending = tempPasswordRef.current;
      if (!pending) {
        setState({ status: "unauthenticated" });
        return;
      }

      const session = await authService.changeTemporaryPassword({
        email: pending.email,
        currentPassword: pending.currentPassword,
        newPassword: input.newPassword,
      });
      await acceptSessionOrRejectRole(session);
    },
    [acceptSessionOrRejectRole, authService],
  );

  const cancelTemporaryPassword = useCallback(() => {
    tempPasswordRef.current = null;
    setState({ status: "unauthenticated" });
  }, []);

  const signOut = useCallback(async () => {
    const [accessToken, refreshToken] = await Promise.all([
      sessionStore.getAccessToken(),
      sessionStore.getRefreshToken(),
    ]);

    let serverLogoutFailed = false;
    if (refreshToken) {
      try {
        await authService.logout(refreshToken, accessToken);
      } catch {
        serverLogoutFailed = true;
      }
    }

    await setUnauthenticated(
      serverLogoutFailed ? { kind: "logout-server-failed" } : undefined,
    );
  }, [authService, sessionStore, setUnauthenticated]);

  const clearNotice = useCallback(() => {
    setState((current) =>
      current.status === "unauthenticated" && current.notice
        ? { status: "unauthenticated" }
        : current,
    );
  }, []);

  const requestPasswordResetOtp = useCallback(
    async (email: string) => {
      await authService.requestPasswordResetOtp(email);
    },
    [authService],
  );

  const resetPassword = useCallback(
    async (input: PasswordResetInput) => {
      await authService.resetPassword(input);
      setState({
        status: "unauthenticated",
        notice: { kind: "password-reset-success" },
      });
    },
    [authService],
  );

  const commitAuthenticatedUser = useCallback(
    async (user: AuthUser): Promise<AuthUser> => {
      await sessionStore.saveCachedUser(toCachedStaffUser(user));
      setState((current) =>
        current.status === "authenticated"
          ? {
              status: "authenticated",
              user,
              isOfflineRestored: false,
            }
          : current,
      );
      return user;
    },
    [sessionStore],
  );

  const refreshProfile = useCallback(async () => {
    const user = await authService.getMe();
    return commitAuthenticatedUser(user);
  }, [authService, commitAuthenticatedUser]);

  const updateProfile = useCallback(
    async (input: UpdateProfileInput) => {
      const user = await authService.updateProfile(input);
      return commitAuthenticatedUser(user);
    },
    [authService, commitAuthenticatedUser],
  );

  const uploadAvatar = useCallback(
    async (file: AvatarFileInput) => {
      const user = await authService.uploadAvatar(file);
      return commitAuthenticatedUser(user);
    },
    [authService, commitAuthenticatedUser],
  );

  const changePassword = useCallback(
    async (input: ChangePasswordInput) => {
      await authService.changePassword(input);
    },
    [authService],
  );

  const listSessions = useCallback(
    async (params?: ListSessionsParams) => authService.listSessions(params),
    [authService],
  );

  const revokeSession = useCallback(
    async (sessionId: string) => {
      await authService.revokeSession(sessionId);
    },
    [authService],
  );

  const revokeOtherSessions = useCallback(async () => {
    await authService.revokeOtherSessions();
  }, [authService]);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      signIn,
      submitTemporaryPassword,
      requestPasswordResetOtp,
      resetPassword,
      cancelTemporaryPassword,
      signOut,
      clearNotice,
      retryRestore: restoreSession,
      refreshProfile,
      updateProfile,
      uploadAvatar,
      changePassword,
      listSessions,
      revokeSession,
      revokeOtherSessions,
    }),
    [
      cancelTemporaryPassword,
      changePassword,
      clearNotice,
      listSessions,
      refreshProfile,
      requestPasswordResetOtp,
      resetPassword,
      restoreSession,
      revokeOtherSessions,
      revokeSession,
      signIn,
      signOut,
      state,
      submitTemporaryPassword,
      updateProfile,
      uploadAvatar,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
