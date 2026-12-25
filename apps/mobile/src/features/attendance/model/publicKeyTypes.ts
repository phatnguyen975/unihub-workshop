export interface PublicKeyRecord {
  readonly keyId: string;
  readonly publicKeyPem: string;
  readonly issuedAt: string;
}

export type PreparationStep = "public-key" | "workshop-detail";

export type OfflineReadinessStatus =
  | "ready"
  | "needs-prep"
  | "stale"
  | "failed"
  | "completed-readonly";
