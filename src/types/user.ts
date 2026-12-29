export const userRoles = ["user", "member", "dev"] as const;
export type UserRole = typeof userRoles[number];
