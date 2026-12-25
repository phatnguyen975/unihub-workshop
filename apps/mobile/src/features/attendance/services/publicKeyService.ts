import type { PublicKeyRecord } from "../model/publicKeyTypes";

export interface PublicKeyService {
  fetchActivePublicKey(): Promise<PublicKeyRecord>;
}
