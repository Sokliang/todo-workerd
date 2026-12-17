
import { isRecord } from "./validation";

const ITERATIONS = 310_000;

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const hash = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    key,
    256,
  );

  return {
    algorithm: "PBKDF2-SHA256",
    iterations: ITERATIONS,
    salt: btoa(String.fromCharCode(...salt)),
    hash: btoa(String.fromCharCode(...new Uint8Array(hash))),
  };
}




export type PasswordHash = {
  algorithm: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  hash: string;
};

export function isPasswordHash(value: unknown): value is PasswordHash {
  return (
    isRecord(value) &&
    value.algorithm === "PBKDF2-SHA256" &&
    typeof value.iterations === "number" &&
    typeof value.salt === "string" &&
    typeof value.hash === "string"
  );
}

export async function verifyPassword(
  password: string,
  stored: PasswordHash,
): Promise<boolean> {
  if (
    stored.algorithm !== "PBKDF2-SHA256" ||
    stored.iterations !== ITERATIONS
  ) {
    return false;
  }

  const salt = Uint8Array.from(
    atob(stored.salt),
    (char) => char.charCodeAt(0),
  );

  const expectedHash = Uint8Array.from(
    atob(stored.hash),
    (char) => char.charCodeAt(0),
  );

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const actualHash = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt,
        iterations: stored.iterations,
        hash: "SHA-256",
      },
      key,
      256,
    ),
  );

  let difference = actualHash.length ^ expectedHash.length;

  for (let i = 0; i < actualHash.length; i++) {
    difference |= actualHash[i] ^ expectedHash[i];
  }

  return difference === 0;
}
