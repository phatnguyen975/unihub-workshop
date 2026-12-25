import * as Crypto from "expo-crypto";

const PEM_HEADER = "-----BEGIN PUBLIC KEY-----";
const PEM_FOOTER = "-----END PUBLIC KEY-----";
const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// ASN.1 DER DigestInfo prefix for SHA-256 (RFC 8017 Section 9.2)
const SHA256_DIGEST_INFO_PREFIX = new Uint8Array([
  0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04,
  0x02, 0x01, 0x05, 0x00, 0x04, 0x20,
]);

interface RsaPublicKeyParams {
  readonly modulus: bigint;
  readonly exponent: bigint;
  readonly modulusByteLength: number;
}

function decodeBase64(input: string): Uint8Array | null {
  const cleaned = input.replace(/[\r\n\s]+/g, "");
  if (cleaned.length === 0 || cleaned.length % 4 !== 0) {
    return null;
  }
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    return null;
  }

  let padding = 0;
  if (cleaned.endsWith("==")) {
    padding = 2;
  } else if (cleaned.endsWith("=")) {
    padding = 1;
  }

  const outputLength = (cleaned.length / 4) * 3 - padding;
  const bytes = new Uint8Array(outputLength);
  let outIndex = 0;

  for (let i = 0; i < cleaned.length; i += 4) {
    const c1 = BASE64_CHARS.indexOf(cleaned[i] ?? "");
    const c2 = BASE64_CHARS.indexOf(cleaned[i + 1] ?? "");
    const ch3 = cleaned[i + 2] ?? "=";
    const ch4 = cleaned[i + 3] ?? "=";
    const c3 = ch3 === "=" ? 0 : BASE64_CHARS.indexOf(ch3);
    const c4 = ch4 === "=" ? 0 : BASE64_CHARS.indexOf(ch4);

    if (c1 < 0 || c2 < 0 || c3 < 0 || c4 < 0) {
      return null;
    }

    const triple = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (outIndex < outputLength) {
      bytes[outIndex++] = (triple >> 16) & 0xff;
    }
    if (ch3 !== "=" && outIndex < outputLength) {
      bytes[outIndex++] = (triple >> 8) & 0xff;
    }
    if (ch4 !== "=" && outIndex < outputLength) {
      bytes[outIndex++] = triple & 0xff;
    }
  }

  return bytes;
}

interface DerReader {
  readonly data: Uint8Array;
  offset: number;
}

function readDerLength(reader: DerReader): number | null {
  if (reader.offset >= reader.data.length) {
    return null;
  }
  const first = reader.data[reader.offset++] ?? 0;
  if ((first & 0x80) === 0) {
    return first;
  }
  const numBytes = first & 0x7f;
  if (
    numBytes === 0 ||
    numBytes > 4 ||
    reader.offset + numBytes > reader.data.length
  ) {
    return null;
  }
  let length = 0;
  for (let i = 0; i < numBytes; i++) {
    length = (length << 8) | (reader.data[reader.offset++] ?? 0);
  }
  return length;
}

function readDerElement(
  reader: DerReader,
  expectedTag: number,
): Uint8Array | null {
  if (reader.offset >= reader.data.length) {
    return null;
  }
  const tag = reader.data[reader.offset++];
  if (tag !== expectedTag) {
    return null;
  }
  const length = readDerLength(reader);
  if (length === null || reader.offset + length > reader.data.length) {
    return null;
  }
  const slice = reader.data.subarray(reader.offset, reader.offset + length);
  reader.offset += length;
  return slice;
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let result = 0n;
  for (const byte of bytes) {
    result = (result << 8n) | BigInt(byte);
  }
  return result;
}

function bigIntToFixedBytes(value: bigint, length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  let remaining = value;
  for (let i = length - 1; i >= 0; i--) {
    bytes[i] = Number(remaining & 0xffn);
    remaining >>= 8n;
  }
  return bytes;
}

function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  if (modulus === 1n) {
    return 0n;
  }
  let result = 1n;
  let b = base % modulus;
  let e = exponent;
  while (e > 0n) {
    if ((e & 1n) === 1n) {
      result = (result * b) % modulus;
    }
    e >>= 1n;
    b = (b * b) % modulus;
  }
  return result;
}

function parseSpkiPublicKeyPem(pem: string): RsaPublicKeyParams | null {
  const trimmed = pem.trim();
  if (!trimmed.startsWith(PEM_HEADER) || !trimmed.endsWith(PEM_FOOTER)) {
    return null;
  }
  const body = trimmed.slice(
    PEM_HEADER.length,
    trimmed.length - PEM_FOOTER.length,
  );
  const der = decodeBase64(body);
  if (!der) {
    return null;
  }

  // SubjectPublicKeyInfo ::= SEQUENCE { algorithm, subjectPublicKey BIT STRING }
  const outerReader: DerReader = { data: der, offset: 0 };
  const spki = readDerElement(outerReader, 0x30);
  if (!spki) {
    return null;
  }

  const spkiReader: DerReader = { data: spki, offset: 0 };
  const algorithm = readDerElement(spkiReader, 0x30);
  const bitString = readDerElement(spkiReader, 0x03);
  if (
    !algorithm ||
    !bitString ||
    bitString.length < 2 ||
    bitString[0] !== 0x00
  ) {
    return null;
  }

  // RSAPublicKey ::= SEQUENCE { modulus INTEGER, publicExponent INTEGER }
  const rsaOuterReader: DerReader = {
    data: bitString.subarray(1),
    offset: 0,
  };
  const rsaSeq = readDerElement(rsaOuterReader, 0x30);
  if (!rsaSeq) {
    return null;
  }

  const rsaReader: DerReader = { data: rsaSeq, offset: 0 };
  const modulusBytes = readDerElement(rsaReader, 0x02);
  const exponentBytes = readDerElement(rsaReader, 0x02);
  if (!modulusBytes || !exponentBytes || modulusBytes.length === 0) {
    return null;
  }

  // Strip leading zero sign byte if present
  const normalizedModulus =
    modulusBytes[0] === 0x00 && modulusBytes.length > 1
      ? modulusBytes.subarray(1)
      : modulusBytes;

  const modulus = bytesToBigInt(normalizedModulus);
  const exponent = bytesToBigInt(exponentBytes);
  if (modulus <= 0n || exponent <= 0n) {
    return null;
  }

  return {
    modulus,
    exponent,
    modulusByteLength: normalizedModulus.length,
  };
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    const parsed = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(parsed)) {
      return null;
    }
    bytes[i] = parsed;
  }
  return bytes;
}

/**
 * Verifies a Base64-encoded PKCS#1 v1.5 SHA256withRSA signature over a UTF-8 message
 * against an X.509 SPKI RSA public key PEM. Pure TypeScript (Expo Go & Jest safe).
 */
export async function verifyRsaSha256Signature(
  message: string,
  signatureBase64: string,
  publicKeyPem: string,
): Promise<boolean> {
  try {
    const key = parseSpkiPublicKeyPem(publicKeyPem);
    if (!key) {
      return false;
    }

    const sigBytes = decodeBase64(signatureBase64);
    if (!sigBytes || sigBytes.length !== key.modulusByteLength) {
      return false;
    }

    const sigInt = bytesToBigInt(sigBytes);
    if (sigInt >= key.modulus) {
      return false;
    }

    const emInt = modPow(sigInt, key.exponent, key.modulus);
    const em = bigIntToFixedBytes(emInt, key.modulusByteLength);

    const digestHex = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      message,
    );
    const digest = hexToBytes(digestHex);
    if (!digest || digest.length !== 32) {
      return false;
    }

    const tLength = SHA256_DIGEST_INFO_PREFIX.length + digest.length;
    const minEmLength = tLength + 11;
    if (em.length < minEmLength) {
      return false;
    }

    if (em[0] !== 0x00 || em[1] !== 0x01) {
      return false;
    }

    const separatorIndex = em.length - tLength - 1;
    if (em[separatorIndex] !== 0x00) {
      return false;
    }

    for (let i = 2; i < separatorIndex; i++) {
      if (em[i] !== 0xff) {
        return false;
      }
    }

    const tStart = separatorIndex + 1;
    for (let i = 0; i < SHA256_DIGEST_INFO_PREFIX.length; i++) {
      if (em[tStart + i] !== SHA256_DIGEST_INFO_PREFIX[i]) {
        return false;
      }
    }

    const digestStart = tStart + SHA256_DIGEST_INFO_PREFIX.length;
    for (let i = 0; i < digest.length; i++) {
      if (em[digestStart + i] !== digest[i]) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}
