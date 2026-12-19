/** Strips the password hash from a user object before it leaves the API. */
export function sanitizeUser<T extends { passwordHash?: string } | null>(
  user: T,
): T {
  if (!user) return user;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash: _passwordHash, ...rest } = user as Record<
    string,
    unknown
  >;
  return rest as T;
}
