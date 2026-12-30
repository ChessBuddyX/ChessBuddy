export const developerRoles = ["dev", "admin"] as const;
export const userRoles = ["user", "member", ...developerRoles] as const;
export type UserRole = typeof userRoles[number];
export type DeveloperRole = typeof developerRoles[number];

export function isDeveloper(role: unknown): role is DeveloperRole {
  return developerRoles.some(value => value === role);
}
