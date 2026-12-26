export interface UpdateProfileInput {
  readonly fullName?: string;
  readonly phoneNumber?: string | null;
}

export interface AvatarFileInput {
  readonly uri: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSize?: number;
}

export interface ChangePasswordInput {
  readonly currentPassword: string;
  readonly newPassword: string;
}

export interface ActiveSession {
  readonly id: string;
  readonly deviceInfo?: string;
  readonly ipAddress?: string;
  readonly createdAt: string;
  readonly isCurrentSession: boolean;
}

export interface SessionsCursor {
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}

export interface SessionsPage {
  readonly items: readonly ActiveSession[];
  readonly cursor: SessionsCursor;
}

export interface ListSessionsParams {
  readonly cursor?: string;
  readonly size?: number;
}
