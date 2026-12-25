export interface ApiErrorOptions {
  readonly status: number;
  readonly type: string;
  readonly title: string;
  readonly detail: string;
  readonly traceId?: string;
  readonly validationErrors?: readonly string[];
  readonly retryAfterSeconds?: number;
  readonly isNetworkError?: boolean;
}

export class ApiError extends Error {
  readonly status: number;
  readonly type: string;
  readonly title: string;
  readonly detail: string;
  readonly traceId?: string;
  readonly validationErrors?: readonly string[];
  readonly retryAfterSeconds?: number;
  readonly isNetworkError: boolean;

  constructor(options: ApiErrorOptions) {
    super(options.detail || options.title);
    this.name = "ApiError";
    this.status = options.status;
    this.type = options.type;
    this.title = options.title;
    this.detail = options.detail;
    this.traceId = options.traceId;
    this.validationErrors = options.validationErrors;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

export interface ApiEnvelope<T> {
  readonly success: boolean;
  readonly message?: string;
  readonly data?: T;
  readonly error?: {
    readonly type?: string;
    readonly title?: string;
    readonly status?: number;
    readonly detail?: string;
    readonly validationErrors?: string[];
  };
  readonly metadata?: {
    readonly processedBy?: string;
    readonly traceId?: string;
  };
}
