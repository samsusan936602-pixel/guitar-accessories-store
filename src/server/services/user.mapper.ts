import type { UserRole } from "@/generated/prisma";

/**
 * DTO mappers for the User resource.
 *
 * Contract (openapi.yaml, frozen v1) requires `role` to be lowercase
 * ("customer" | "admin"), while the Prisma enum is uppercase
 * (CUSTOMER | ADMIN). The DB layer keeps uppercase; we map only at
 * serialization time.
 */

export type RoleDto = "customer" | "admin";

export function toRoleDto(role: UserRole | string): RoleDto {
  return role === "ADMIN" ? "admin" : "customer";
}

export function toUserDto<T extends { role: UserRole | string }>(
  user: T,
): Omit<T, "role"> & { role: RoleDto } {
  return { ...user, role: toRoleDto(user.role) };
}
