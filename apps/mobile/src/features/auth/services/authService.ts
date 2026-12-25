import type {
  AuthSessionResponse,
  AuthTokens,
  AuthUser,
  LoginCredentials,
  TemporaryPasswordChangeInput,
} from "../model/authTypes";

export interface AuthService {
  login(credentials: LoginCredentials): Promise<AuthSessionResponse>;
  changeTemporaryPassword(
    input: TemporaryPasswordChangeInput,
  ): Promise<AuthSessionResponse>;
  refresh(refreshToken: string): Promise<AuthTokens>;
  logout(refreshToken: string, accessToken?: string | null): Promise<void>;
  getMe(): Promise<AuthUser>;
}
