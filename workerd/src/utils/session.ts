
const SESSION_DURATION_DAYS = 7;

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}


export async function hashSessionToken(token: string) {
  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );

  return toBase64Url(new Uint8Array(hashBuffer));
}

export async function createSessionToken() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = toBase64Url(randomBytes);


  const tokenHash = await hashSessionToken(token);

  const expiresAt = new Date(
    Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000,
  );

  return {
    id: crypto.randomUUID(),
    token,
    tokenHash,
    expiresAt,
  };
}


