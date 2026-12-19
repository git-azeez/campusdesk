/**
 * In-memory access-token store.
 *
 * The access token never touches localStorage/sessionStorage/cookies: it lives
 * in this module for the lifetime of the tab. The refresh token lives in an
 * httpOnly cookie that only Next server code can read (`/api/auth/*`), so a
 * stolen XSS payload cannot exfiltrate a long-lived credential.
 */
let accessToken: string | null = null;

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },
  set(token: string | null): void {
    accessToken = token;
  },
  clear(): void {
    accessToken = null;
  },
};
