import { verifyRsaSha256Signature } from "./rsaVerify";

interface NodeCryptoModule {
  createHash(algorithm: string): {
    update(
      data: string,
      encoding: string,
    ): { digest(encoding: string): string };
  };
  generateKeyPairSync(
    type: "rsa",
    options: {
      modulusLength: number;
      publicKeyEncoding: { type: "spki"; format: "pem" };
      privateKeyEncoding: { type: "pkcs8"; format: "pem" };
    },
  ): { publicKey: string; privateKey: string };
  sign(
    algorithm: string,
    data: Uint8Array,
    privateKey: string,
  ): { toString(encoding: string): string };
}

jest.mock("expo-crypto", () => {
  const cryptoMod = jest.requireActual<NodeCryptoModule>("node:crypto");
  return {
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
    digestStringAsync: jest.fn(async (_algorithm: string, data: string) =>
      cryptoMod.createHash("sha256").update(data, "utf8").digest("hex"),
    ),
  };
});

const nodeCrypto = jest.requireActual<NodeCryptoModule>("node:crypto");

function utf8Bytes(input: string): Uint8Array {
  return new TextEncoder().encode(input);
}

describe("verifyRsaSha256Signature", () => {
  const { publicKey, privateKey } = nodeCrypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const { publicKey: otherPublicKey } = nodeCrypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const payload = JSON.stringify({
    registrationId: "a1b2c3d4-0000-4000-a000-000000000001",
    workshopId: "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10",
    studentId: "f7a8b9c0-0000-4000-a000-000000000002",
    issuedAt: "2026-10-13T08:00:00Z",
  });

  const validSignature = nodeCrypto
    .sign("RSA-SHA256", utf8Bytes(payload), privateKey)
    .toString("base64");

  it("returns true for a valid SHA256withRSA signature", async () => {
    await expect(
      verifyRsaSha256Signature(payload, validSignature, publicKey),
    ).resolves.toBe(true);
  });

  it("returns false when payload is tampered", async () => {
    const tampered = payload.replace("08:00:00Z", "09:00:00Z");
    await expect(
      verifyRsaSha256Signature(tampered, validSignature, publicKey),
    ).resolves.toBe(false);
  });

  it("returns false when signature byte is altered", async () => {
    const firstChar = validSignature[0] === "A" ? "B" : "A";
    const altered = `${firstChar}${validSignature.slice(1)}`;
    await expect(
      verifyRsaSha256Signature(payload, altered, publicKey),
    ).resolves.toBe(false);
  });

  it("returns false for wrong public key", async () => {
    await expect(
      verifyRsaSha256Signature(payload, validSignature, otherPublicKey),
    ).resolves.toBe(false);
  });

  it("returns false for invalid Base64 signature", async () => {
    await expect(
      verifyRsaSha256Signature(payload, "!!!not-base64!!!", publicKey),
    ).resolves.toBe(false);
  });

  it("returns false for malformed PEM public key", async () => {
    await expect(
      verifyRsaSha256Signature(payload, validSignature, "not-a-pem"),
    ).resolves.toBe(false);
  });
});
