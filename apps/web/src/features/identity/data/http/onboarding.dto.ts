/**
 * Private wire types for the approved registration contract.
 * They must not cross the `features/identity/services` boundary.
 */
export interface RegisterStudentRequest {
  email: string;
  password: string;
  fullName: string;
}

export interface ActivateStudentRequest {
  email: string;
  otp: string;
}

export interface ResendActivationRequest {
  email: string;
  purpose: "ACTIVATION";
}

export interface RegisterStudentResponse {
  userId?: string;
}
