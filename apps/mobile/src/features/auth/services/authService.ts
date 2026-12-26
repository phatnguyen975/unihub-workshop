import type {
  AvatarFileInput,
  ChangePasswordInput,
  ListSessionsParams,
  SessionsPage,
  UpdateProfileInput,
} from "../model/accountTypes";
import type {
  AuthSessionResponse,
  AuthTokens,
  AuthUser,
  LoginCredentials,
  PasswordResetInput,
  TemporaryPasswordChangeInput,
} from "../model/authTypes";

export interface AuthService {
  login(credentials: LoginCredentials): Promise<AuthSessionResponse>;
  changeTemporaryPassword(
    input: TemporaryPasswordChangeInput,
  ): Promise<AuthSessionResponse>;
  requestPasswordResetOtp(email: string): Promise<void>;
  resetPassword(input: PasswordResetInput): Promise<void>;
  refresh(refreshToken: string): Promise<AuthTokens>;
  logout(refreshToken: string, accessToken?: string | null): Promise<void>;
  getMe(): Promise<AuthUser>;
  updateProfile(input: UpdateProfileInput): Promise<AuthUser>;
  uploadAvatar(file: AvatarFileInput): Promise<AuthUser>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  listSessions(params?: ListSessionsParams): Promise<SessionsPage>;
  revokeSession(sessionId: string): Promise<void>;
  revokeOtherSessions(): Promise<void>;
}
