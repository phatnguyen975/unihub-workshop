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
}
